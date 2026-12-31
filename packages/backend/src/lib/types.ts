/** Domain types stored in DynamoDB and returned by the API. */

export type MediaFormFactor = 'VHS' | 'MiniDV' | 'DVD' | 'CD' | 'Other';

export const MEDIA_FORM_FACTORS: readonly MediaFormFactor[] = [
  'VHS',
  'MiniDV',
  'DVD',
  'CD',
  'Other',
];

export type RequestStatus = 'Received' | 'Ready' | 'Downloaded';

export interface Customer {
  customer_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  mailing_address?: string;
  created_at: string;
  /** `account_id` of the owning provider. Absent on records that predate ownership. */
  owner_id?: string;
}

/** A provider. `account_id` is permanent; `cognito_sub` changes if the login is replaced. */
export interface Account {
  account_id: string;
  cognito_sub: string;
}

export interface ServiceRequest {
  service_request_id: string;
  customer_id: string;
  date: string;
  status: RequestStatus;
}

export interface Item {
  item_id: string;
  service_request_id: string;
  media_form_factor: MediaFormFactor;
  downloaded_by_customer: boolean;
  s3_bucket?: string;
  s3_key?: string;
  time_downloaded_by_customer?: string;
}

export interface DownloadLink {
  token: string;
  item_id: string;
  expires_at: string;
  ttl_epoch: number;
}
