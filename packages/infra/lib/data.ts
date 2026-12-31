import { RemovalPolicy } from 'aws-cdk-lib';
import {
  AttributeType,
  BillingMode,
  ProjectionType,
  Table,
  TableEncryption,
} from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';

/** The five DynamoDB tables. All share on-demand billing, PITR and DESTROY. */
export class DigitizeData extends Construct {
  readonly customerTable: Table;
  readonly requestTable: Table;
  readonly itemTable: Table;
  readonly linkTable: Table;
  readonly accountTable: Table;

  constructor(scope: Construct, id: string) {
    super(scope, id);

    const common = {
      billingMode: BillingMode.PAY_PER_REQUEST,
      encryption: TableEncryption.AWS_MANAGED,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      removalPolicy: RemovalPolicy.DESTROY,
    } as const;

    this.customerTable = new Table(this, 'CustomerTable', {
      tableName: 'digitize-customer',
      partitionKey: { name: 'customer_id', type: AttributeType.STRING },
      ...common,
    });
    // Sparse: records without an owner are not in the index.
    this.customerTable.addGlobalSecondaryIndex({
      indexName: 'owner_id-index',
      partitionKey: { name: 'owner_id', type: AttributeType.STRING },
      sortKey: { name: 'created_at', type: AttributeType.STRING },
      projectionType: ProjectionType.ALL,
    });

    this.requestTable = new Table(this, 'RequestTable', {
      tableName: 'digitize-service-request',
      partitionKey: { name: 'service_request_id', type: AttributeType.STRING },
      ...common,
    });
    this.requestTable.addGlobalSecondaryIndex({
      indexName: 'customer_id-index',
      partitionKey: { name: 'customer_id', type: AttributeType.STRING },
      projectionType: ProjectionType.ALL,
    });

    this.itemTable = new Table(this, 'ItemTable', {
      tableName: 'digitize-item',
      partitionKey: { name: 'item_id', type: AttributeType.STRING },
      ...common,
    });
    this.itemTable.addGlobalSecondaryIndex({
      indexName: 'service_request_id-index',
      partitionKey: { name: 'service_request_id', type: AttributeType.STRING },
      projectionType: ProjectionType.ALL,
    });

    this.linkTable = new Table(this, 'LinkTable', {
      tableName: 'digitize-download-link',
      partitionKey: { name: 'token', type: AttributeType.STRING },
      timeToLiveAttribute: 'ttl_epoch',
      ...common,
    });

    // Provider accounts. Written only by backend/scripts/create-account.mjs.
    this.accountTable = new Table(this, 'AccountTable', {
      tableName: 'digitize-account',
      partitionKey: { name: 'account_id', type: AttributeType.STRING },
      ...common,
    });
    this.accountTable.addGlobalSecondaryIndex({
      indexName: 'cognito_sub-index',
      partitionKey: { name: 'cognito_sub', type: AttributeType.STRING },
      projectionType: ProjectionType.ALL,
    });
  }
}
