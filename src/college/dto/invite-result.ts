export type InviteRowResultStatus =
  | 'invited'
  | 'already_member'
  | 'linked'
  | 'conflict'
  | 'invalid'
  | 'resent';

export type InviteRowResult = {
  email: string;
  status: InviteRowResultStatus;
  message: string;
};

export type UploadInvitesResponse = {
  summary: {
    invited: number;
    alreadyMember: number;
    linked: number;
    conflict: number;
    invalid: number;
    resent: number;
  };
  results: InviteRowResult[];
};
