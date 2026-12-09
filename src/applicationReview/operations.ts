import { graphql } from '../gql'

// The review screens hold personal and fiscal data, so every operation uses fetchPolicy 'no-cache':
// nothing of an application is kept in the Apollo cache.

export const ApplicationReviewDetail = graphql(`
  fragment ApplicationReviewDetail on StoreApplicationReview {
    id
    status
    applicantEmail
    submittedAt
    createdAt
    updatedAt
    reviewer { id name }
    statusHistory {
      status at reason actorId actorName
      reasons { section field message }
    }
    company {
      personType legalName tradeName rfc taxRegime invoiceEmail scianCode website socialLinks
      fiscalAddress { street exteriorNumber interiorNumber neighborhood municipality state postalCode }
      incorporationDeed { deedNumber notaryName notaryNumber date mercantileFolio }
    }
    legalRepresentative {
      firstName lastName secondLastName curp birthDate position email mobilePhone
      idDocument { type numberMasked }
      powerOfAttorney { deedNumber notaryName date }
    }
    branches {
      name phone pickupEnabled deliveryEnabled deliveryFee freeDeliveryThreshold
      address { street exteriorNumber interiorNumber neighborhood municipality state postalCode }
      weeklySchedule { dayOfWeek open close }
      sanitaryPermit { type number }
    }
    bank { bankName clabeMasked accountHolder resolvedBank { code name } }
    employees { name email phone role branchIndexes vehicleType driverLicenseNumber }
    consents { kind currentVersion acceptedVersion acceptedAt upToDate }
    documents { kind branchIndex status required contentType bytes issuedOn uploadedAt }
    warnings { code field }
    approval { startedAt completedAt complete storeIds ownerUserId ownerExistingAccount }
  }
`)

export const StoreApplicationsQuery = graphql(`
  query StoreApplications($status: StoreApplicationStatus, $search: String, $limit: Int!, $offset: Int!) {
    storeApplications(status: $status, search: $search, limit: $limit, offset: $offset) {
      total
      items {
        id status applicantEmail tradeName legalName rfc personType branchCount employeeCount submittedAt createdAt updatedAt
        reviewer { id name }
      }
    }
  }
`)

export const StoreApplicationReviewQuery = graphql(`
  query StoreApplicationReview($id: ID!) {
    storeApplication(id: $id) { ...ApplicationReviewDetail }
  }
`)

export const PendingStoreApplicationsCountQuery = graphql(`
  query PendingStoreApplicationsCount {
    pendingStoreApplicationsCount
  }
`)

/** A short-lived signed URL: it is opened right away and never stored (no cache, no state). */
export const StoreApplicationDocumentUrlQuery = graphql(`
  query StoreApplicationDocumentUrl($id: ID!, $kind: StoreApplicationDocumentKind!, $branchIndex: Int) {
    storeApplicationDocumentUrl(id: $id, kind: $kind, branchIndex: $branchIndex) { url expiresAt }
  }
`)

export const StartStoreApplicationReviewMutation = graphql(`
  mutation StartStoreApplicationReview($id: ID!) {
    startStoreApplicationReview(id: $id) { ...ApplicationReviewDetail }
  }
`)

export const RequestStoreApplicationChangesMutation = graphql(`
  mutation RequestStoreApplicationChanges($id: ID!, $reasons: [StoreApplicationChangeReasonInput!]!) {
    requestStoreApplicationChanges(id: $id, reasons: $reasons) { ...ApplicationReviewDetail }
  }
`)

export const RejectStoreApplicationMutation = graphql(`
  mutation RejectStoreApplication($id: ID!, $reason: String!) {
    rejectStoreApplication(id: $id, reason: $reason) { ...ApplicationReviewDetail }
  }
`)

export const ApproveStoreApplicationMutation = graphql(`
  mutation ApproveStoreApplication($id: ID!) {
    approveStoreApplication(id: $id) {
      storeIds ownerUserId provisioningComplete
      notices { code email role }
      application { ...ApplicationReviewDetail }
    }
  }
`)
