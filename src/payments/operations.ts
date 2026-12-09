import { graphql } from '../gql'

// Sensitive: run with fetchPolicy 'no-cache' so none of it (account state, secrets, links) lands in the Apollo cache.
export const StorePaymentAccountQuery = graphql(`
  query StorePaymentAccount($storeId: ID!) {
    storePaymentAccount(storeId: $storeId) {
      storeId connected transfersStatus payoutsStatus requirementsDue cardPaymentsEnabled syncedAt
    }
  }
`)

export const CreateStorePaymentOnboardingSession = graphql(`
  mutation CreateStorePaymentOnboardingSession($storeId: ID!) {
    createStorePaymentOnboardingSession(storeId: $storeId) { clientSecret publishableKey expiresAt }
  }
`)

export const CreateStorePaymentDashboardLink = graphql(`
  mutation CreateStorePaymentDashboardLink($storeId: ID!) {
    createStorePaymentDashboardLink(storeId: $storeId) { url expiresAt }
  }
`)

export const RefreshStorePaymentAccount = graphql(`
  mutation RefreshStorePaymentAccount($storeId: ID!) {
    refreshStorePaymentAccount(storeId: $storeId) {
      storeId connected transfersStatus payoutsStatus requirementsDue cardPaymentsEnabled syncedAt
    }
  }
`)
