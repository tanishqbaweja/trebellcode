import { useLayoutEffect, useRef, type InputHTMLAttributes } from "react";

/**
 * A field for a secret. What is typed stands in the field alone: React keeps a copy of a field's value in the page's markup, where whatever takes the
 * page as text would have it too.
 */
export function HiddenInput({ value, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "defaultValue"> & { readonly value: string }) {
  const field = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (field.current!.value !== value) field.current!.value = value;
  });
  return <input {...rest} ref={field} type="password" />;
}
