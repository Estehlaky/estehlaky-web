/** A two-factor step that is waiting for its code: which sign-in it belongs to and where the code was sent. */
export interface Challenge {
  id: string;
  /** The email or phone the API looks the account up by. */
  identifier: string;
  sentTo: string[];
}
