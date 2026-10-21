import { cssInterop } from "nativewind";
import { MotiView } from "moti";

// Third-party components don't understand `className` until NativeWind is
// told to map it onto their `style` prop.
cssInterop(MotiView, { className: "style" });
