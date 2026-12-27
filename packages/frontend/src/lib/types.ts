export type MediaFormFactor = 'VHS' | 'MiniDV' | 'DVD' | 'CD' | 'Other';

export const MEDIA_FORM_FACTORS: MediaFormFactor[] = [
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
  file_name?: string;
}

export interface CustomerInput {
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  mailing_address?: string;
}

export interface SendLinksResult {
  status: RequestStatus;
  links_sent: number;
  expires_at: string;
}

export interface UploadUrlResult {
  item_id: string;
  upload_url: string;
  s3_key: string;
}
