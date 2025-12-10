import {
  CreateTableCommand,
  DescribeTableCommand,
  DynamoDBClient
} from "@aws-sdk/client-dynamodb";

const TABLE_NAME = "UserBalances";

const client = new DynamoDBClient({
  region: "local",
  endpoint: "http://localhost:8000",
  credentials: {
    accessKeyId: "dummy",
    secretAccessKey: "dummy",
  },
});

async function ensureTable() {
  try {
    await client.send(new DescribeTableCommand({ TableName: TABLE_NAME }));
    console.log(`Table ${TABLE_NAME} already exists.`);
    return;
  } catch (err: any) {
    if (err.name !== "ResourceNotFoundException") {
      console.error("Describe table failed:", err);
      return;
    }
    console.log(`Table ${TABLE_NAME} does not exist. Creating...`);
  }

  const cmd = new CreateTableCommand({
    TableName: TABLE_NAME,
    AttributeDefinitions: [
      { AttributeName: "pk", AttributeType: "S" },
      { AttributeName: "sk", AttributeType: "S" },
    ],
    KeySchema: [
      { AttributeName: "pk", KeyType: "HASH" },
      { AttributeName: "sk", KeyType: "RANGE" },
    ],
    BillingMode: "PAY_PER_REQUEST",
  });

  await client.send(cmd);
  console.log(`Table ${TABLE_NAME} created successfully.`);
}

ensureTable();
