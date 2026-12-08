import * as React from "react";
import { useTranslation } from "react-i18next";
import { Input } from "./input";
import { isValidPhone } from "@/lib/phone";

export const PhoneInput = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ value, onBlur, onChange, id, ...props }, ref) => {
    const { t } = useTranslation();
    const generatedId = React.useId();
    const errorId = `${id ?? generatedId}-error`;
    const [touched, setTouched] = React.useState(false);
    const invalid = !isValidPhone(String(value ?? ""));
    const localRef = React.useRef<HTMLInputElement | null>(null);
    React.useEffect(() => {
      localRef.current?.setCustomValidity(invalid ? t("phoneValidation.invalid") : "");
    }, [invalid, t]);
    return <>
      <Input {...props} id={id} value={value} ref={(node) => {
        localRef.current = node;
        if (typeof ref === "function") ref(node); else if (ref) ref.current = node;
      }} type="tel" inputMode="tel" dir="ltr" autoComplete={props.autoComplete ?? "tel"}
        maxLength={40} placeholder={props.placeholder ?? "070 123 4567"}
        aria-invalid={invalid && touched} aria-describedby={invalid && touched ? errorId : props["aria-describedby"]}
        onChange={(e) => { e.currentTarget.setCustomValidity(isValidPhone(e.target.value) ? "" : t("phoneValidation.invalid")); onChange?.(e); }}
        onBlur={(e) => { setTouched(true); onBlur?.(e); }} onInvalid={() => setTouched(true)} />
      {invalid && touched && <p id={errorId} role="alert" className="text-xs text-destructive mt-1">{t("phoneValidation.invalid")}</p>}
    </>;
  },
);
PhoneInput.displayName = "PhoneInput";