export type SignInFields = Readonly<{
  identifier: string;
  password: string;
}>;

export type SignInResult =
  | { status: 'authenticated' }
  | { status: 'rejected' }
  | { status: 'unavailable' };

// This is a UI port. F04 still owns the choice of credentials and transport.
export type Authentication =
  | { status: 'unavailable' }
  | {
      status: 'available';
      signIn(fields: SignInFields, signal: AbortSignal): Promise<SignInResult>;
    };

export const authentication: Authentication = { status: 'unavailable' };
