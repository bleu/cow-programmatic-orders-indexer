import { and, eq } from "ponder";
import { ponder } from "ponder:registry";
import { conditionalOrder, trade } from "ponder:schema";
import {
  COMPOSABLE_COW_ADDRESS,
  PERPETUAL_SWAP_ORDER_HANDLER_ADDRESS,
} from "./consts";
import { ComposableCowAbi } from "../abis/ComposableCowAbi";
import { Address, toHex, zeroAddress } from "viem";
import {
  hashOrder,
  OrderBalance,
  OrderSigningUtils,
  OrderKind,
  setGlobalAdapter,
} from "@cowprotocol/cow-sdk";
import { ADAPTER } from "./cowSdk";

setGlobalAdapter(ADAPTER);

ponder.on(
  "ComposableCow:ConditionalOrderCreated",
  async ({ event, context }) => {
    await context.db
      .insert(conditionalOrder)
      .values({
        id: event.id,
        owner: event.args.owner,
        staticInput: event.args.params.staticInput,
        handler: event.args.params.handler,
        salt: event.args.params.salt,
      })
      .onConflictDoNothing();
  }
);

ponder.on("GPv2Settlement:Trade", async ({ event, context }) => {
  const owner = event.args.owner;

  const perpetualOrders = await context.db.sql
    .select()
    .from(conditionalOrder)
    .where(
      and(
        eq(conditionalOrder.owner, owner),
        eq(conditionalOrder.handler, PERPETUAL_SWAP_ORDER_HANDLER_ADDRESS)
      )
    );

  if (!perpetualOrders.length) {
    return;
  }

  for (const perpetualOrder of perpetualOrders) {
    const tradableOrderWithSignature = await context.client.readContract({
      address: COMPOSABLE_COW_ADDRESS,
      abi: ComposableCowAbi,
      functionName: "getTradeableOrderWithSignature",
      args: [
        perpetualOrder.owner as Address,
        {
          handler: perpetualOrder.handler as Address,
          salt: perpetualOrder.salt as Address,
          staticInput: perpetualOrder.staticInput as Address,
        },
        "0x",
        [],
      ],
      blockNumber: event.block.number - 1n,
    });

    const domain = await OrderSigningUtils.getDomain(context.chain.id);

    const tradableOrder = tradableOrderWithSignature[0];

    const orderDigest = hashOrder(domain, {
      sellToken: tradableOrder.sellToken,
      buyToken: tradableOrder.buyToken,
      sellAmount: tradableOrder.sellAmount,
      buyAmount: tradableOrder.buyAmount,
      receiver:
        tradableOrder.receiver == zeroAddress
          ? undefined
          : tradableOrder.receiver,
      validTo: tradableOrder.validTo,
      appData: tradableOrder.appData,
      feeAmount: tradableOrder.feeAmount,
      kind: OrderKind.SELL, // TODO: decode perpetualOrder kind from tradable perpetualOrder
      partiallyFillable: tradableOrder.partiallyFillable,
      sellTokenBalance: OrderBalance.ERC20,
      buyTokenBalance: OrderBalance.ERC20,
    });

    const orderUid = `${orderDigest}${owner.slice(2)}${toHex(
      tradableOrder.validTo
    ).slice(2)}` as `0x${string}`;

    if (orderUid.toLowerCase() === event.args.orderUid) {
      await context.db.insert(trade).values([
        {
          id: event.id,
          orderUid: event.args.orderUid,
          conditionalOrderId: perpetualOrder.id,
        },
      ]);
    }
  }
});
