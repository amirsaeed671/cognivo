-- ============================================================================
-- Case-insensitive usernames with a live availability check, a difficulty
-- floor for served questions, a harder authored verbal bank, and the new
-- "visual" free-play category.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- usernames: "Amir" and "amir" must not both exist (impersonation on the
-- leaderboard). Existing case-variant clashes, if any, keep the oldest row's
-- name and get a numeric suffix on the others.
-- ----------------------------------------------------------------------------
with ranked as (
  select id, username,
         row_number() over (partition by lower(username) order by created_at, id) as rn
  from profiles
  where username is not null
)
update profiles p
set username = left(r.username, 16) || '_' || r.rn
from ranked r
where p.id = r.id and r.rn > 1;

create unique index if not exists profiles_username_lower_key on profiles (lower(username));

-- Longer generated handles so two guest sign-ups can't realistically clash
-- on the unique index (which would make the sign-up itself fail).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, 'player_' || substr(replace(new.id::text, '-', ''), 1, 10))
  on conflict (id) do nothing;
  return new;
end;
$$;

-- True when nobody else holds this name (case-insensitively). The caller's
-- own row doesn't count, so changing only the capitalisation is allowed.
create or replace function is_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_username ~ '^[A-Za-z0-9_.]{3,20}$'
    and not exists (
      select 1 from profiles
      where lower(username) = lower(p_username)
        and id is distinct from auth.uid()
    );
$$;

grant execute on function is_username_available(text) to authenticated;

-- ----------------------------------------------------------------------------
-- categories: visual patterns are generated on-device for free play.
-- ----------------------------------------------------------------------------
alter table user_progress drop constraint if exists user_progress_category_check;
alter table user_progress add constraint user_progress_category_check
  check (category in ('numerical', 'logical', 'verbal', 'quantitative', 'visual'));

-- ----------------------------------------------------------------------------
-- get_next_questions: add a difficulty floor so trivial authored questions
-- are never served. Dropped and recreated because the signature changes.
-- ----------------------------------------------------------------------------
drop function if exists get_next_questions(text, int);

create or replace function get_next_questions(
  p_category text,
  p_limit int default 10,
  p_min_difficulty int default 3
)
returns setof questions
language sql
security definer
set search_path = public
as $$
  with pool as (
    select q.* from questions q
    where q.category = p_category and q.difficulty >= p_min_difficulty
  ),
  unseen as (
    select p.*
    from pool p
    where not exists (
      select 1 from user_question_history h
      where h.user_id = auth.uid() and h.question_id = p.id
    )
    order by random()
    limit p_limit
  ),
  fallback as (
    select p.*
    from pool p
    join user_question_history h on h.question_id = p.id
    where h.user_id = auth.uid()
    order by h.last_shown_at asc
    limit p_limit
  )
  select * from unseen
  union all
  select * from fallback
  limit p_limit;
$$;

grant execute on function get_next_questions(text, int, int) to authenticated;

-- ----------------------------------------------------------------------------
-- Harder authored verbal questions (difficulty 3-5). Hand-reviewed for a
-- single defensible answer.
-- ----------------------------------------------------------------------------
insert into questions (category, subtype, difficulty, prompt, options, correct_option_id, explanation, source)
select 'verbal', v.subtype, v.difficulty, v.prompt, v.options::jsonb, v.correct, v.explanation, 'authored'
from (values
  ('analogy', 3, 'Ornithologist is to birds as entomologist is to ?',
   '[{"id":"a","text":"Fossils"},{"id":"b","text":"Insects"},{"id":"c","text":"Words"},{"id":"d","text":"Fish"}]',
   'b', 'An ornithologist studies birds; an entomologist studies insects.'),
  ('analogy', 4, 'Myopia is to sight as amnesia is to ?',
   '[{"id":"a","text":"Hearing"},{"id":"b","text":"Speech"},{"id":"c","text":"Memory"},{"id":"d","text":"Sleep"}]',
   'c', 'Myopia is an impairment of sight; amnesia is an impairment of memory.'),
  ('analogy', 4, 'Cartographer is to map as lexicographer is to ?',
   '[{"id":"a","text":"Atlas"},{"id":"b","text":"Dictionary"},{"id":"c","text":"Grammar"},{"id":"d","text":"Typewriter"}]',
   'b', 'A cartographer compiles maps; a lexicographer compiles dictionaries.'),
  ('analogy', 4, 'Gregarious is to sociable as taciturn is to ?',
   '[{"id":"a","text":"Talkative"},{"id":"b","text":"Angry"},{"id":"c","text":"Reserved"},{"id":"d","text":"Lazy"}]',
   'c', 'Gregarious means sociable; taciturn means reserved and saying little.'),
  ('analogy', 5, 'Pristine is to soiled as candid is to ?',
   '[{"id":"a","text":"Honest"},{"id":"b","text":"Deceptive"},{"id":"c","text":"Clean"},{"id":"d","text":"Open"}]',
   'b', 'Pristine is the opposite of soiled; candid (frank, honest) is the opposite of deceptive.'),
  ('analogy', 5, 'Fetter is to movement as censor is to ?',
   '[{"id":"a","text":"Expression"},{"id":"b","text":"Prison"},{"id":"c","text":"Newspaper"},{"id":"d","text":"Judge"}]',
   'a', 'A fetter restricts movement; a censor restricts expression.'),

  ('synonym', 4, 'Which word is closest in meaning to LOQUACIOUS?',
   '[{"id":"a","text":"Silent"},{"id":"b","text":"Wise"},{"id":"c","text":"Talkative"},{"id":"d","text":"Cheerful"}]',
   'c', 'Loquacious means tending to talk a great deal.'),
  ('synonym', 4, 'Which word is closest in meaning to UBIQUITOUS?',
   '[{"id":"a","text":"Unique"},{"id":"b","text":"Omnipresent"},{"id":"c","text":"Scarce"},{"id":"d","text":"Invisible"}]',
   'b', 'Ubiquitous means found everywhere — omnipresent.'),
  ('synonym', 4, 'Which word is closest in meaning to MAGNANIMOUS?',
   '[{"id":"a","text":"Generous"},{"id":"b","text":"Enormous"},{"id":"c","text":"Arrogant"},{"id":"d","text":"Timid"}]',
   'a', 'Magnanimous means generous and forgiving, especially towards a rival.'),
  ('synonym', 5, 'Which word is closest in meaning to OBDURATE?',
   '[{"id":"a","text":"Obedient"},{"id":"b","text":"Durable"},{"id":"c","text":"Gentle"},{"id":"d","text":"Stubborn"}]',
   'd', 'Obdurate means stubbornly refusing to change one''s mind.'),
  ('synonym', 5, 'Which word is closest in meaning to ESOTERIC?',
   '[{"id":"a","text":"Popular"},{"id":"b","text":"Obscure"},{"id":"c","text":"External"},{"id":"d","text":"Elegant"}]',
   'b', 'Esoteric means understood by only a small group — obscure.'),

  ('antonym', 3, 'Which word is most nearly OPPOSITE in meaning to FRUGAL?',
   '[{"id":"a","text":"Thrifty"},{"id":"b","text":"Careful"},{"id":"c","text":"Extravagant"},{"id":"d","text":"Poor"}]',
   'c', 'Frugal means sparing with money; extravagant means spending too much.'),
  ('antonym', 3, 'Which word is most nearly OPPOSITE in meaning to TRANSIENT?',
   '[{"id":"a","text":"Permanent"},{"id":"b","text":"Fleeting"},{"id":"c","text":"Moving"},{"id":"d","text":"Brief"}]',
   'a', 'Transient means lasting only a short time; permanent is the opposite.'),
  ('antonym', 4, 'Which word is most nearly OPPOSITE in meaning to ZENITH?',
   '[{"id":"a","text":"Peak"},{"id":"b","text":"Summit"},{"id":"c","text":"Horizon"},{"id":"d","text":"Nadir"}]',
   'd', 'The zenith is the highest point; the nadir is the lowest point.'),
  ('antonym', 5, 'Which word is most nearly OPPOSITE in meaning to AMELIORATE?',
   '[{"id":"a","text":"Improve"},{"id":"b","text":"Worsen"},{"id":"c","text":"Soften"},{"id":"d","text":"Delay"}]',
   'b', 'Ameliorate means to make something better; worsen is the opposite.'),

  ('odd_one_out_word', 3, 'Which word is the odd one out?',
   '[{"id":"a","text":"Sonnet"},{"id":"b","text":"Haiku"},{"id":"c","text":"Limerick"},{"id":"d","text":"Novella"}]',
   'd', 'A sonnet, haiku and limerick are forms of poem; a novella is prose fiction.'),
  ('odd_one_out_word', 3, 'Which word is the odd one out?',
   '[{"id":"a","text":"Simile"},{"id":"b","text":"Metaphor"},{"id":"c","text":"Paragraph"},{"id":"d","text":"Personification"}]',
   'c', 'Simile, metaphor and personification are figures of speech; a paragraph is a unit of text.'),
  ('odd_one_out_word', 4, 'Which word is the odd one out?',
   '[{"id":"a","text":"Celsius"},{"id":"b","text":"Kelvin"},{"id":"c","text":"Pascal"},{"id":"d","text":"Fahrenheit"}]',
   'c', 'Celsius, Kelvin and Fahrenheit are temperature scales; the pascal is a unit of pressure.'),
  ('odd_one_out_word', 4, 'Which word is the odd one out?',
   '[{"id":"a","text":"Rhombus"},{"id":"b","text":"Trapezium"},{"id":"c","text":"Parallelogram"},{"id":"d","text":"Pentagon"}]',
   'd', 'A rhombus, trapezium and parallelogram all have four sides; a pentagon has five.'),
  ('odd_one_out_word', 5, 'Which word is the odd one out?',
   '[{"id":"a","text":"Mitochondria"},{"id":"b","text":"Ribosome"},{"id":"c","text":"Neuron"},{"id":"d","text":"Nucleus"}]',
   'c', 'Mitochondria, ribosomes and the nucleus are parts inside a cell; a neuron is a whole cell.'),

  ('sentence_completion', 3, 'Choose the word that best completes the sentence: "The diplomat''s ___ reply avoided offending either side."',
   '[{"id":"a","text":"tactful"},{"id":"b","text":"blunt"},{"id":"c","text":"hostile"},{"id":"d","text":"careless"}]',
   'a', 'A reply that avoids offending anyone is tactful.'),
  ('sentence_completion', 4, 'Choose the word that best completes the sentence: "Although the evidence seemed ___, the jury found it too circumstantial to convict."',
   '[{"id":"a","text":"irrelevant"},{"id":"b","text":"compelling"},{"id":"c","text":"fabricated"},{"id":"d","text":"absent"}]',
   'b', '"Although" signals contrast: the evidence seemed strong (compelling) yet was not enough.'),
  ('sentence_completion', 4, 'Choose the word that best completes the sentence: "Far from being ___, the new policy was greeted with widespread criticism."',
   '[{"id":"a","text":"controversial"},{"id":"b","text":"expensive"},{"id":"c","text":"popular"},{"id":"d","text":"delayed"}]',
   'c', '"Far from being" sets up the opposite of what happened: criticism, so not popular.'),
  ('sentence_completion', 5, 'Choose the word that best completes the sentence: "The lecture was so ___ that even experts in the field struggled to follow it."',
   '[{"id":"a","text":"lucid"},{"id":"b","text":"brief"},{"id":"c","text":"entertaining"},{"id":"d","text":"abstruse"}]',
   'd', 'Abstruse means difficult to understand — fitting a lecture even experts struggled with.'),

  ('word_relationship', 4, 'Which pair has the same relationship as DRIZZLE : DOWNPOUR?',
   '[{"id":"a","text":"Rain : Snow"},{"id":"b","text":"Breeze : Gale"},{"id":"c","text":"Cloud : Sky"},{"id":"d","text":"Thunder : Lightning"}]',
   'b', 'A drizzle is a light form of a downpour; a breeze is a light form of a gale.'),
  ('word_relationship', 4, 'Which pair has the same relationship as AUTHOR : MANUSCRIPT?',
   '[{"id":"a","text":"Reader : Book"},{"id":"b","text":"Painter : Gallery"},{"id":"c","text":"Architect : Blueprint"},{"id":"d","text":"Teacher : School"}]',
   'c', 'An author produces a manuscript; an architect produces a blueprint.')
) as v(subtype, difficulty, prompt, options, correct, explanation)
where not exists (
  select 1 from questions q where q.source = 'authored' and q.prompt = v.prompt
    and q.options = v.options::jsonb
);
