import { graphql } from '../gql'

/**
 * The public invitation operations: the invitation token is their credential, so the Apollo auth link never attaches
 * a stored session to them (a stale or other user's token must not turn a valid link into UNAUTHENTICATED).
 * `AcceptStoreInvitationForAccount` is not here: it needs the signed-in session.
 */
export const INVITATION_PUBLIC_OPERATIONS = ['StoreInvitation', 'AcceptStoreInvitation']

// Every operation is run with fetchPolicy 'no-cache': the token, the e-mail and the password never reach the Apollo cache.

export const StoreInvitationQuery = graphql(`
  query StoreInvitation($token: String!) {
    storeInvitation(token: $token) {
      kind
      role
      email
      name
      tradeName
      stores { id name }
      accountExists
      privacyNoticeRequired
      privacyNoticeVersion
      expiresAt
    }
  }
`)

export const AcceptStoreInvitationMutation = graphql(`
  mutation AcceptStoreInvitation($input: AcceptStoreInvitationInput!) {
    acceptStoreInvitation(input: $input) {
      token
      expiresIn
      refreshToken
      user { id name email role }
      access { userId role permissions stores { id name } degraded }
      menu {
        id title order path
        children { id title order path children { id title order path } }
      }
    }
  }
`)

export const AcceptStoreInvitationForAccountMutation = graphql(`
  mutation AcceptStoreInvitationForAccount($token: String!, $privacyNotice: LegalConsentInput) {
    acceptStoreInvitationForAccount(token: $token, privacyNotice: $privacyNotice) {
      token
      expiresIn
      refreshToken
      user { id name email role }
      access { userId role permissions stores { id name } degraded }
      menu {
        id title order path
        children { id title order path children { id title order path } }
      }
    }
  }
`)

/** The pending invitations of one branch, for its OWNER or an ADMIN (the staff screen). They carry no token. */
export const StoreInvitationsQuery = graphql(`
  query StoreInvitations($storeId: ID!) {
    storeInvitations(storeId: $storeId) {
      id kind role email name status expired expiresAt emailStatus
    }
  }
`)

export const ReissueStoreInvitationMutation = graphql(`
  mutation ReissueStoreInvitation($id: ID!) {
    reissueStoreInvitation(id: $id) { id status expired expiresAt emailStatus }
  }
`)
