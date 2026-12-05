import { useRef, useState } from 'react';
import { FieldError, Input, Label, TextField, Description } from '@heroui/react';
import { Check, Pencil, X } from 'lucide-react';
import KeyButton from '@/components/ui/KeyButton';
import { Hint } from '@/components/ui/InfoTip';
import { MAX_USERNAME_LENGTH, usernameError } from '@/lib/shareResult';

type Props = { name: string; isDefault?: boolean; onSave: (name: string) => void };

/** The name printed on the card, with an "Edit name" key that swaps in a validated text field. */
export default function ShareNameField({ name, isDefault = false, onSave }: Props) {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(name);
    const [error, setError] = useState('');
    const editKey = useRef<HTMLButtonElement>(null);
    const open = () => { setDraft(name); setError(''); setEditing(true); };
    const close = () => { setEditing(false); setError(''); requestAnimationFrame(() => editKey.current?.focus()); };
    const save = () => {
        const problem = usernameError(draft);
        if (problem) { setError(problem); return; }
        onSave(draft.normalize('NFC').trim());
        close();
    };
    if (!editing) return <div className="share-name">
        <div className="share-name__text">
            <span className="share-control-label">Name on the card</span>
            <strong className="share-name__value">{name}</strong>
            {isDefault && <span className="share-hint">Placeholder name. Add yours before you share.</span>}
        </div>
        <KeyButton ref={editKey} size="sm" variant={isDefault ? 'primary' : 'secondary'} onPress={open}><Pencil size={14} aria-hidden="true" />Edit name</KeyButton>
    </div>;
    return <form className="share-name share-name--editing" onSubmit={event => { event.preventDefault(); save(); }} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); close(); } }}>
        <TextField className="share-name__field" value={draft} onChange={value => { setDraft(value); if (error) setError(''); }} isRequired isInvalid={!!error} maxLength={MAX_USERNAME_LENGTH} autoComplete="nickname" autoFocus fullWidth>
            <Label>Name on the card</Label>
            <Input placeholder="e.g. Keyboard ninja" onFocus={event => event.target.select()} />
            {error ? <FieldError>{error}</FieldError> : <Description>Up to {MAX_USERNAME_LENGTH} characters. Anyone with the link can see it.</Description>}
        </TextField>
        <div className="share-name__actions">
            <Hint text="Save name"><KeyButton isIconOnly size="sm" variant="primary" type="submit" aria-label="Save name"><Check size={15} aria-hidden="true" /></KeyButton></Hint>
            <Hint text="Cancel"><KeyButton isIconOnly size="sm" variant="ghost" aria-label="Cancel name change" onPress={close}><X size={15} aria-hidden="true" /></KeyButton></Hint>
        </div>
    </form>;
}
