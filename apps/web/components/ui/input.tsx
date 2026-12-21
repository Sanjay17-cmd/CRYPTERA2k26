import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "h-10 w-full rounded-md border border-[#dfe3e8] bg-white px-3 text-sm text-[#1d2939] outline-none transition placeholder:text-[#98a2b3] focus:border-[#c3a267] focus:ring-2 focus:ring-[#c3a267]/15",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";
