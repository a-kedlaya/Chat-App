import { useEffect, useState } from 'react';
import colorFor from '../colorFor';
import KeyTag from './KeyTag';

const SLOW_AFTER = 4000;

const MODES = {
  join: {
    title: 'Join a room',
    roomHint: 'The name sets the tag’s colour, so a typo looks wrong.',
    submit: 'Join room',
    busy: 'Joining…',
  },
  create: {
    title: 'Create a room',
    roomHint: 'People join by typing this exactly, capitals included.',
    passwordHint: 'Share it with the people you want in. It can’t be changed later.',
    submit: 'Create room',
    busy: 'Creating…',
  },
};

const REQUIRED = {
  room: 'Enter the room name.',
  password: 'Enter the room password.',
  username: 'Enter the name people will see.',
};

// Holds a value back until it has stopped changing, so the tag picks its colour
// when you pause instead of flickering on every letter.
function useSettled(value, delay) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

function Field({ label, name, hint, error, children, ...input }) {
  const note = error || hint;
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <div className="control">
        <input
          id={name}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${name}-note` : undefined}
          {...input}
        />
        {children}
      </div>
      {note && (
        <p id={`${name}-note`} className={error ? 'note note-error' : 'note'}>
          {note}
        </p>
      )}
    </div>
  );
}

function JoinScreen({ initial, onJoin, onCreate }) {
  const [mode, setMode] = useState('join');
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);

  const color = useSettled(colorFor(values.room), 350);
  const copy = MODES[mode];

  const change = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined, form: undefined }));
  };

  const switchMode = (next) => {
    setMode(next);
    setErrors({});
  };

  const submit = async (event) => {
    event.preventDefault();
    const { elements } = event.currentTarget;

    const missing = Object.keys(REQUIRED).filter((name) => !values[name].trim());
    if (missing.length > 0) {
      setErrors(Object.fromEntries(missing.map((name) => [name, REQUIRED[name]])));
      elements[missing[0]].focus();
      return;
    }

    setErrors({});
    setBusy(true);
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER);
    try {
      await (mode === 'create' ? onCreate(values) : onJoin(values));
    } catch (err) {
      if (err.created) setMode('join');
      setErrors({ [err.field || 'form']: err.message });
      setBusy(false);
    } finally {
      clearTimeout(timer);
      setSlow(false);
    }
  };

  return (
    <div className="join" data-color={color}>
      <div className="join-tag">
        <KeyTag name={values.room} color={color} />
      </div>

      <main className="join-main">
        <h1>Chat Rooms</h1>
        <p className="lead">Private rooms that open with a name and a password. No account needed.</p>

        <form onSubmit={submit} noValidate>
          <fieldset className="modes" disabled={busy}>
            <legend className="sr-only">What do you want to do?</legend>
            {Object.entries(MODES).map(([key, { title }]) => (
              <label key={key}>
                <input
                  type="radio"
                  name="mode"
                  className="sr-only"
                  checked={mode === key}
                  onChange={() => switchMode(key)}
                />
                <span>{title}</span>
              </label>
            ))}
          </fieldset>

          <fieldset className="fields" disabled={busy}>
            <legend className="sr-only">{copy.title}</legend>
            <Field
              label="Room name"
              name="room"
              value={values.room}
              onChange={change}
              hint={copy.roomHint}
              error={errors.room}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
            <Field
              label="Room password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={values.password}
              onChange={change}
              hint={copy.passwordHint}
              error={errors.password}
              autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            >
              <button
                type="button"
                className="reveal"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((shown) => !shown)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </Field>
            <Field
              label="Your name"
              name="username"
              value={values.username}
              onChange={change}
              error={errors.username}
              autoComplete="nickname"
              autoCorrect="off"
              spellCheck={false}
            />
          </fieldset>

          {errors.form && (
            <p className="note note-error form-error" role="alert">
              {errors.form}
            </p>
          )}

          <button type="submit" className="primary" disabled={busy}>
            {busy ? (slow ? 'Waking the server…' : copy.busy) : copy.submit}
          </button>
          <p className="note" role="status">
            {slow && 'The server sleeps when nobody is chatting. Waking it can take up to a minute.'}
          </p>
        </form>

        <footer>
          Created by <strong>Abhiram</strong>
        </footer>
      </main>
    </div>
  );
}

export default JoinScreen;
