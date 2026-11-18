import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  UserRound,
} from 'lucide-react';
import { useNavigate } from 'react-router';
import { paths } from '../../app/paths';
import { TextField } from '../../components/TextField';
import { Button, Notice } from '../../components/ui';
import type {
  Authentication,
  SignInFields,
  SignInResult,
} from './authentication';

function getErrors(fields: SignInFields) {
  return {
    identifier: fields.identifier.trim()
      ? undefined
      : 'Enter an account identifier.',
    password: fields.password ? undefined : 'Enter a password.',
  };
}

export function SignInForm({
  authentication,
}: {
  authentication: Authentication;
}) {
  const navigate = useNavigate();
  const [fields, setFields] = useState<SignInFields>({
    identifier: '',
    password: '',
  });
  const [touched, setTouched] = useState({
    identifier: false,
    password: false,
  });
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] =
    useState<Exclude<SignInResult['status'], 'authenticated'>>();
  const activeRequest = useRef<AbortController | null>(null);
  const identifier = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const available = authentication.status === 'available';
  const errors = getErrors(fields);

  useEffect(() => () => activeRequest.current?.abort(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (authentication.status !== 'available' || activeRequest.current) return;
    setTouched({ identifier: true, password: true });
    if (errors.identifier || errors.password) {
      (errors.identifier ? identifier : password).current?.focus();
      return;
    }

    const request = new AbortController();
    activeRequest.current = request;
    setPending(true);
    setFailure(undefined);

    try {
      const result = await authentication.signIn(
        { identifier: fields.identifier.trim(), password: fields.password },
        request.signal,
      );
      if (request.signal.aborted) return;
      if (result.status === 'authenticated') {
        void navigate(paths.workspace, { replace: true });
        return;
      }
      setFailure(result.status);
    } catch {
      if (!request.signal.aborted) setFailure('unavailable');
    } finally {
      activeRequest.current = null;
      if (!request.signal.aborted) setPending(false);
    }
  }

  return (
    <>
      <form
        className="grid grid-cols-1 gap-5"
        noValidate
        autoComplete={available ? 'on' : 'off'}
        aria-busy={pending}
        onSubmit={(event) => {
          void submit(event);
        }}
      >
        <TextField
          ref={identifier}
          id="account-identifier"
          label="Account identifier"
          leading={<UserRound size={18} />}
          placeholder="Enter your identifier"
          autoComplete={available ? 'username' : 'off'}
          autoCapitalize="none"
          spellCheck={false}
          required
          disabled={pending}
          error={touched.identifier ? errors.identifier : undefined}
          value={fields.identifier}
          onChange={(event) =>
            setFields({ ...fields, identifier: event.target.value })
          }
          onBlur={() => setTouched({ ...touched, identifier: true })}
        />
        <TextField
          ref={password}
          id="password"
          label="Password"
          leading={<KeyRound size={18} />}
          trailing={
            <Button
              variant="quiet"
              className="field-toggle"
              aria-label={visible ? 'Hide password' : 'Show password'}
              aria-controls="password"
              onClick={() => setVisible(!visible)}
              disabled={pending}
            >
              {visible ? (
                <EyeOff size={19} aria-hidden="true" />
              ) : (
                <Eye size={19} aria-hidden="true" />
              )}
            </Button>
          }
          type={visible ? 'text' : 'password'}
          placeholder="Enter your password"
          autoComplete={available ? 'current-password' : 'off'}
          autoCapitalize="none"
          spellCheck={false}
          required
          disabled={pending}
          error={touched.password ? errors.password : undefined}
          value={fields.password}
          onChange={(event) =>
            setFields({ ...fields, password: event.target.value })
          }
          onBlur={() => setTouched({ ...touched, password: true })}
        />
        {failure && (
          <Notice tone="error" title="Sign-in failed">
            <p>
              {failure === 'rejected'
                ? 'Check your sign-in details and try again.'
                : 'The sign-in service could not be reached. Try again later.'}
            </p>
          </Notice>
        )}
        <Button
          type="submit"
          disabled={!available || pending}
          aria-describedby={available ? undefined : 'sign-in-availability'}
        >
          {pending ? (
            <>
              Signing in{' '}
              <LoaderCircle
                size={17}
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            </>
          ) : (
            <>
              Sign in <ArrowRight size={17} aria-hidden="true" />
            </>
          )}
        </Button>
      </form>
      <span className="sr-only" role="status">
        {pending ? 'Signing in' : ''}
      </span>
    </>
  );
}
