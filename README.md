# Programmatic Orders API

A proof of concept demonstrating how to match CoW Protocol order UIDs with Perpetual Swap conditional orders using an event-driven indexing approach.

## Overview

This project shows how to track and correlate conditional orders created via [ComposableCoW](https://github.com/cowprotocol/composable-cow) with their actual trades on the GPv2Settlement contract. It specifically focuses on **Perpetual Swap orders**, a type of programmatic order that executes recurring swaps.

## How Order UID Matching Works

CoW Protocol order UIDs are 112-character hex strings composed of three parts:

```
orderUid = [32-byte order digest] + [20-byte owner address] + [4-byte validTo timestamp]
```

The challenge with programmatic orders is that the order details are not stored on-chain at creation time. Instead, they are computed dynamically by a handler contract when the order is ready to be executed.

### Matching Flow

```
1. ConditionalOrderCreated event
   └── Store: owner, handler, salt, staticInput

2. GPv2Settlement:Trade event
   ├── Look up conditional orders by owner + perpetual swap handler
   ├── For each matching order:
   │   ├── Call getTradeableOrderWithSignature() on ComposableCoW
   │   ├── Hash the returned GPv2Order to get the digest
   │   ├── Reconstruct orderUid = digest + owner + validTo
   │   └── Compare with trade event's orderUid
   └── If match found → Record the link in database
```

### Key Steps

1. **Index conditional orders**: When a `ConditionalOrderCreated` event is emitted, store the order parameters (owner, handler, salt, staticInput).

2. **Listen for trades**: When a `Trade` event occurs on GPv2Settlement, query for all perpetual swap orders belonging to that owner.

3. **Reconstruct the order**: Call `getTradeableOrderWithSignature()` on the ComposableCoW contract to get the current executable order details.

4. **Compute the order UID**: Hash the order using CoW Protocol's standard hashing function and concatenate with owner and validTo.

5. **Match**: Compare the computed UID with the trade event's orderUid to establish the link.

## Architecture

Built with [Ponder](https://ponder.sh), an event indexing framework, the application:

- Listens to `ComposableCoW:ConditionalOrderCreated` events
- Listens to `GPv2Settlement:Trade` events
- Exposes GraphQL and SQL APIs for querying matched orders

## Contract Addresses (Ethereum Mainnet)

| Contract | Address |
|----------|---------|
| ComposableCoW | `0xfdaFc9d1902f4e0b84f65F49f244b32b31013b74` |
| GPv2Settlement | `0x9008D19f58AAbD9eD0D60971565AA8510560ab41` |
| Perpetual Swap Handler | `0x519ba24e959e33b3b6220ca98bd353d8c2d89920` |

## Getting Started

### Prerequisites

- Node.js >= 18.14
- An Ethereum mainnet RPC URL

### Installation

```bash
pnpm install
```

### Configuration

Set your RPC URL in the environment:

```bash
export MAINNET_RPC_URL="https://your-rpc-url"
```

### Running

Development mode with hot reload:

```bash
pnpm dev
```

Production mode:

```bash
pnpm start
```

### API Endpoints

- **GraphQL**: `http://localhost:42069/graphql`
- **SQL**: `http://localhost:42069/sql`

## Database Schema

### conditionalOrder

Stores all conditional orders indexed from ComposableCoW.

| Field | Type | Description |
|-------|------|-------------|
| id | text | Event ID (primary key) |
| owner | text | Order owner address |
| handler | text | Handler contract address |
| salt | text | Order salt |
| staticInput | text | Static input for the handler |

### trades

Links trade events to their corresponding conditional orders.

| Field | Type | Description |
|-------|------|-------------|
| id | text | Trade event ID (primary key) |
| orderUid | text | The matched order UID |
| conditionalOrderId | text | Reference to conditional order |

## Limitations

This is a proof of concept with the following limitations:

- Only indexes a specific block range on mainnet
- Only matches Perpetual Swap orders (single handler address)
- Order kind is hardcoded to SELL (TODO: decode from perpetual order data)

## Dependencies

- [@cowprotocol/cow-sdk](https://github.com/cowprotocol/cow-sdk) - Order hashing utilities
- [@cowprotocol/sdk-viem-adapter](https://github.com/cowprotocol/sdk-viem-adapter) - Viem provider adapter
- [ponder](https://ponder.sh) - Blockchain event indexing framework
- [viem](https://viem.sh) - Ethereum client library
