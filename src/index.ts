import { ponder } from "ponder:registry";
import { conditionalOrder, orders } from "ponder:schema";
import { decodeAbiParameters, encodeAbiParameters, Hex, keccak256 } from "viem";
import { PERPETUAL_ORDER_EXAMPLE } from "./perpetualOrderExample";
import { toFunctionSelector } from "viem";

export const SAFE_SIGNATURE_SELECTOR = toFunctionSelector(
  "safeSignature(bytes32,bytes32,bytes,bytes)"
);

ponder.on(
  "ComposableCow:ConditionalOrderCreated",
  async ({ event, context }) => {
    const encoded = encodeAbiParameters(
      [
        {
          type: "tuple",
          components: [
            { name: "handler", type: "address" },
            { name: "salt", type: "bytes32" },
            { name: "staticInput", type: "bytes" },
          ],
        },
      ],
      [
        {
          handler: event.args.params.handler,
          salt: event.args.params.salt,
          staticInput: event.args.params.staticInput,
        },
      ]
    );
    const hash = keccak256(encoded);

    await context.db
      .insert(conditionalOrder)
      .values({
        id: event.id,
        owner: event.args.owner,
        staticInput: event.args.params.staticInput,
        handler: event.args.params.handler,
        salt: event.args.params.salt,
        hash: hash,
        txHash: event.transaction.hash,
      })
      .onConflictDoNothing();

    // Try to match with perpetual order example for PoC purposes
    const { isSafe, data: signatureData } = getSignatureSelectorAndData(
      PERPETUAL_ORDER_EXAMPLE.signature as Hex
    );

    if (!isSafe) {
      return;
    }

    const { payload } = decodeSafeSignatureData(signatureData as Hex);

    const signatureHash = hashComposableCoWPayload(payload);

    if (signatureHash.toLowerCase() !== hash.toLowerCase()) {
      return;
    }

    await context.db
      .insert(orders)
      .values({
        orderUid: PERPETUAL_ORDER_EXAMPLE.uid,
        conditionalOrderId: event.id,
      })
      .onConflictDoNothing();
  }
);

function getEip1271OwnerAndSignature(encodedSignature: Hex) {
  const owner = encodedSignature.slice(0, 42);
  const signature = "0x" + encodedSignature.slice(42);

  return {
    owner,
    signature,
  };
}

function getSignatureSelectorAndData(signature: Hex) {
  const selector = signature.slice(0, 10);

  const data = "0x" + signature.slice(10);

  const isSafe =
    selector.toLowerCase() === SAFE_SIGNATURE_SELECTOR.toLowerCase();

  return {
    selector,
    data,
    isSafe,
  };
}

function decodeSafeSignatureData(signatureData: Hex) {
  const [domainSeparator, typeHash, encodeData, payload] = decodeAbiParameters(
    [
      { name: "domainSeparator", type: "bytes32" },
      { name: "typeHash", type: "bytes32" },
      { name: "encodeData", type: "bytes" },
      { name: "payload", type: "bytes" },
    ],
    signatureData
  );

  return {
    domainSeparator,
    typeHash,
    encodeData,
    payload,
  };
}

function hashComposableCoWPayload(payload: Hex) {
  const [decoded] = decodeAbiParameters(
    [
      {
        type: "tuple",
        components: [
          { name: "proof", type: "bytes32[]" },
          {
            name: "params",
            type: "tuple",
            components: [
              { name: "handler", type: "address" },
              { name: "salt", type: "bytes32" },
              { name: "staticInput", type: "bytes" },
            ],
          },
          { name: "offchainInput", type: "bytes" },
        ],
      },
    ],
    payload
  );

  const encoded = encodeAbiParameters(
    [
      {
        type: "tuple",
        components: [
          { name: "handler", type: "address" },
          { name: "salt", type: "bytes32" },
          { name: "staticInput", type: "bytes" },
        ],
      },
    ],
    [decoded.params]
  );

  return keccak256(encoded);
}
