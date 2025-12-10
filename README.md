# Commands to Run Transaction API

## 1. Clone Repo
git clone https://github.com/spshubham/transaction-api.git
cd transaction-api

## 2.Install Dependencies
npm install

## 3.Start DynamoDB Local
docker run -d --name dynamodb-local -p 8000:8000 amazon/dynamodb-local

## 4.Verify
docker ps

## 5.Create Table
npm run create-table

## 6.Run
npm run dev
