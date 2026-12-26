import { ApiError, CLIENT_ERROR } from './api-client';

export interface FriendlyError {
  title: string;
  description: string;
}

export function describeError(error: unknown): FriendlyError {
  if (!(error instanceof ApiError)) {
    return { title: 'Something went wrong', description: 'An unexpected error occurred in the app.' };
  }
  switch (error.code) {
    case CLIENT_ERROR.NETWORK_ERROR:
      return { title: 'API unreachable', description: 'Could not connect to mero-investment-api. Check that the backend is running (npm run dev in mero-investment-api).' };
    case CLIENT_ERROR.INVALID_RESPONSE:
      return { title: 'Unexpected response', description: `${error.message}. Check VITE_API_BASE_URL and the dev proxy target.` };
    case 'INSTRUMENT_NOT_FOUND':
      return { title: 'Unknown symbol', description: 'No listed instrument has this symbol.' };
    case 'QUOTE_NOT_AVAILABLE':
      return { title: 'No quote yet', description: 'No quote has been stored for this symbol. Run npm run sync in mero-investment-api.' };
    case 'UPSTREAM_UNAVAILABLE':
      return { title: 'NEPSE unavailable', description: 'The NEPSE data source could not be reached and no stored data exists yet.' };
    case 'UPSTREAM_TIMEOUT':
      return { title: 'NEPSE timed out', description: 'The NEPSE data source did not respond in time. Try again shortly.' };
    case 'REFRESH_FAILED':
      return { title: 'Refresh failed', description: 'NEPSE responded with data that could not be used.' };
    case 'DATABASE_ERROR':
      return { title: 'Database unavailable', description: 'The backend cannot reach its database right now.' };
    case 'INVALID_CREDENTIALS':
      return { title: 'Could not sign in', description: error.message };
    case 'UNAUTHENTICATED':
      return { title: 'Signed out', description: 'Please log in again.' };
    case 'EMAIL_TAKEN':
      return { title: 'Email already registered', description: 'Log in instead, or use another email.' };
    case 'ACCOUNT_PENDING':
      return { title: 'Waiting for approval', description: 'An admin still needs to approve your account. Try again once you hear back.' };
    case 'ACCOUNT_REJECTED':
      return { title: 'Sign-up not approved', description: error.message };
    case 'ACCOUNT_SUSPENDED':
      return { title: 'Account suspended', description: 'Contact the platform team if you think this is a mistake.' };
    case 'FORBIDDEN':
    case 'READ_ONLY':
    case 'PORTFOLIO_SUSPENDED':
    case 'ADMIN_SESSION_REQUIRED':
      return { title: 'Not allowed', description: error.message };
    case 'NOT_FOUND':
      return { title: 'Not found', description: error.message };
    case 'INVALID_STATE':
      return { title: "Can't do that right now", description: error.message };
    case 'FILE_REJECTED':
    case 'PAYLOAD_TOO_LARGE':
      return { title: 'File not accepted', description: error.message };
    case 'RATE_LIMITED':
      return { title: 'Too many requests', description: 'Please wait a moment before trying again.' };
    case 'VALIDATION_ERROR':
      return {
        title: 'Invalid request',
        description: error.details?.issues?.map((i) => `${i.path}: ${i.message}`).join('; ') || error.message,
      };
    default:
      return { title: 'Request failed', description: error.message };
  }
}
