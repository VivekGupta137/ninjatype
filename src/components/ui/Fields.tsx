import type { ComponentProps, ReactNode } from "react";
import { Label, ListBox, Select } from "@heroui/react";
import { FileTrigger } from "react-aria-components";
import { Upload } from "lucide-react";
import KeyButton from "./KeyButton";
import { FormTextField, type FormTextFieldProps } from "./Form";
import "@/styles/ui.css";

/** `[id, label]`, or an object when the option needs an icon or a trailing badge (e.g. a ★ PRO pill). */
export type SelectOption = readonly [id: string, label: string] | SelectOptionItem;
export type SelectOptionItem = {
    id: string;
    label: string;
    /** Leading icon (lucide, `aria-hidden`); shown in the list and the trigger. */
    icon?: ReactNode;
    /** Trailing element, e.g. `<ProBadge />`. Decorative: say it in `label`'s `textValue` too if it matters. */
    end?: ReactNode;
    /** Accessible/typeahead name when `end` adds meaning (defaults to `label`). */
    textValue?: string;
};

const toItem = (option: SelectOption): SelectOptionItem => (Array.isArray(option) ? { id: option[0], label: option[1] } : option as SelectOptionItem);

export interface SelectFieldProps {
    label: ReactNode;
    value: string;
    onChange: (value: string) => void;
    options: readonly SelectOption[];
    placeholder?: string;
    isDisabled?: boolean;
    className?: string;
    /** Keep the label for screen readers only (compact toolbars; the trigger icon/value must make the purpose obvious). */
    hideLabel?: boolean;
    /** Icon shown in the trigger before the value (e.g. a calendar for a period filter). */
    startIcon?: ReactNode;
}

/** Labelled single-choice dropdown (HeroUI Select + ListBox). Use instead of a native `<select>`. */
export function SelectField({ label, value, onChange, options, placeholder, isDisabled, className, hideLabel, startIcon }: SelectFieldProps) {
    const items = options.map(toItem);
    const rich = items.some(item => item.icon || item.end);
    return (
        <Select value={value} onChange={v => onChange(String(v ?? value))} placeholder={placeholder} isDisabled={isDisabled} className={[rich && "select-rich", className].filter(Boolean).join(" ") || undefined}>
            <Label className={hideLabel ? "sr-only" : undefined}>{label}</Label>
            <Select.Trigger>
                {startIcon && <span className="select-start-icon" aria-hidden="true">{startIcon}</span>}
                <Select.Value />
                <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
                <ListBox>
                    {items.map(item => (
                        <ListBox.Item id={item.id} key={item.id} textValue={item.textValue ?? item.label}>
                            {rich ? (
                                <span className="select-option">
                                    {item.icon && <span className="select-option__icon" aria-hidden="true">{item.icon}</span>}
                                    <span className="select-option__label">{item.label}</span>
                                    {item.end && <span className="select-option__end">{item.end}</span>}
                                </span>
                            ) : <Label>{item.label}</Label>}
                        </ListBox.Item>
                    ))}
                </ListBox>
            </Select.Popover>
        </Select>
    );
}

export type PasswordFieldProps = Omit<FormTextFieldProps, "type" | "label" | "name" | "multiline" | "rows"> & {
    label?: ReactNode;
    name?: string;
    /** `new-password` when creating, `current-password` when signing in. */
    autoComplete?: "new-password" | "current-password";
};

/** Password input with a show/hide key. Controlled; works with or without `useZodForm` (pass `error` yourself). */
export function PasswordField({ label = "Password", name = "password", autoComplete = "current-password", ...props }: PasswordFieldProps) {
    return <FormTextField type="password" label={label} name={name} autoComplete={autoComplete} {...props} />;
}

export interface FileKeyProps extends Omit<ComponentProps<typeof KeyButton>, "onPress" | "children"> {
    /** Called with the chosen files. */
    onSelect: (files: File[]) => void;
    /** MIME types or extensions, e.g. `["application/json", ".json"]`. */
    accept?: string[];
    multiple?: boolean;
    children?: ReactNode;
}

/** File-upload key: a `KeyButton` that opens the browser file picker (React Aria FileTrigger). */
export function FileKey({ onSelect, accept, multiple, children = "Upload file", variant = "secondary", size = "sm", ...props }: FileKeyProps) {
    return (
        <FileTrigger acceptedFileTypes={accept} allowsMultiple={multiple}
            onSelect={list => { if (!list) return; onSelect(Array.from(list)); }}>
            <KeyButton variant={variant} size={size} {...props}><Upload size={14} aria-hidden="true" />{children}</KeyButton>
        </FileTrigger>
    );
}
