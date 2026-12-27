# Digitize PRD doc

This document describes an application to manage customer service requests to convert VHS, MiniDV, CDs, DVDs, and other older video and audio storage to a digital format.

## Key workflows

### Receive a service request

* When I receive a service request, i need to capture the customer information. The info first name, last name, email and phone number is required. Optional info includes the mailing address.

### Digitize the content and store it in S3

* A service request can include multiple items where an item is defined as a VHS cassette, MiniDV cassette, CD, DVD etc.
* For each item, once the content is digitized, I want to store it in an S3 bucket and have it organized in a folder. The folder path is /first_name+last_name/service_request_date_utc

### Notify customer that content is ready to download

* In the UI, i want to go to the service request which lists all the files that have the digitized content and I want create pre-signed urls so that they can be downloaded. An email should be sent to the customer with the download links.
* When the customer downloads the file(s), i want to get a notification. Also, I want to store when the customer downloaded the file(s).

### Basic website functionality

* I want to be able to login to the application using Oauth.
* I want see a list of all my customers and be able to navigate to their service requests and for each service request to see the status of their service request.

## Data model

### customer

Table name: customer
- customer_id (uuid)
- first_name
- last_name
- email
- phone_number

Table name: service_request
- service_request_id
- customer_id
- date

Table name: item
- item_id
- service_request_id
- media_form_factor (VHS,MiniDV,DVD,CD,etc)
- s3_bucket
- s3_key
- downloaded_by_customer (true/false)
- time_downloaded_by_customer

## Folder locations

Put the frontend code in folder `frontend`.
Put the backend api code in folder `backend`.
Put the infrastructure code in folder `infra`.
