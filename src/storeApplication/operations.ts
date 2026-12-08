import { graphql } from '../gql'

/**
 * The public store application operations: they authenticate with the draft token only, so the Apollo auth link
 * never attaches a shopper or staff session to them.
 */
export const STORE_APPLICATION_OPERATIONS = [
  'StartStoreApplication', 'VerifyStoreApplicationEmail', 'SaveStoreApplicationDraft', 'SubmitStoreApplication', 'StoreApplicationStatus',
  'RequestStoreApplicationUpload', 'ConfirmStoreApplicationUpload', 'RemoveStoreApplicationDocument',
]

// Every operation uses fetchPolicy 'no-cache': the application holds personal data, so it is never kept in the Apollo cache.

export const StoreApplicationView = graphql(`
  fragment StoreApplicationView on StoreApplication {
    id
    status
    applicantEmail
    editable
    statusHistory { status at reason }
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
      address { street exteriorNumber interiorNumber neighborhood municipality state postalCode lat lng }
      weeklySchedule { dayOfWeek open close }
      sanitaryPermit { type number }
    }
    bank { bankName clabeMasked accountHolder resolvedBank { code name } }
    employees { name email phone role branchIndexes vehicleType driverLicenseNumber }
    consents { kind currentVersion acceptedVersion upToDate }
    documents { kind branchIndex status required contentType bytes issuedOn uploadedAt }
    warnings { code field }
    submittedAt
  }
`)

export const StartStoreApplicationMutation = graphql(`
  mutation StartStoreApplication($email: String!) {
    startStoreApplication(email: $email) { accepted }
  }
`)

export const VerifyStoreApplicationEmailMutation = graphql(`
  mutation VerifyStoreApplicationEmail($email: String!, $code: String!) {
    verifyStoreApplicationEmail(email: $email, code: $code) { token expiresAt }
  }
`)

export const SaveStoreApplicationDraftMutation = graphql(`
  mutation SaveStoreApplicationDraft($token: String!, $input: StoreApplicationInput!) {
    saveStoreApplicationDraft(token: $token, input: $input) { ...StoreApplicationView }
  }
`)

export const SubmitStoreApplicationMutation = graphql(`
  mutation SubmitStoreApplication($token: String!) {
    submitStoreApplication(token: $token) { ...StoreApplicationView }
  }
`)

export const StoreApplicationStatusQuery = graphql(`
  query StoreApplicationStatus($token: String!) {
    storeApplicationStatus(token: $token) { ...StoreApplicationView }
  }
`)

export const RequestStoreApplicationUploadMutation = graphql(`
  mutation RequestStoreApplicationUpload($token: String!, $kind: StoreApplicationDocumentKind!, $branchIndex: Int, $contentType: String!, $size: Int!, $issuedOn: String) {
    requestStoreApplicationUpload(token: $token, kind: $kind, branchIndex: $branchIndex, contentType: $contentType, size: $size, issuedOn: $issuedOn) {
      uploadId uploadUrl expiresAt maxBytes
      fields { name value }
    }
  }
`)

export const ConfirmStoreApplicationUploadMutation = graphql(`
  mutation ConfirmStoreApplicationUpload($token: String!, $uploadId: ID!) {
    confirmStoreApplicationUpload(token: $token, uploadId: $uploadId) { ...StoreApplicationView }
  }
`)

export const RemoveStoreApplicationDocumentMutation = graphql(`
  mutation RemoveStoreApplicationDocument($token: String!, $kind: StoreApplicationDocumentKind!, $branchIndex: Int) {
    removeStoreApplicationDocument(token: $token, kind: $kind, branchIndex: $branchIndex) { ...StoreApplicationView }
  }
`)
