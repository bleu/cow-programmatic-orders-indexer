import { createConfig } from "ponder";

import { ComposableCowAbi } from "./abis/ComposableCowAbi";
import { GPv2SettlementAbi } from "./abis/GPv2SettlementAbi";
import { COMPOSABLE_COW_ADDRESS, GPV2_SETTLEMENT_ADDRESS } from "./src/consts";

export default createConfig({
  chains: {
    mainnet: {
      id: 1,
      rpc: process.env.MAINNET_RPC_URL!,
    },
  },
  contracts: {
    ComposableCow: {
      chain: "mainnet",
      abi: ComposableCowAbi,
      address: COMPOSABLE_COW_ADDRESS,
      startBlock: 17883049,
      endBlock: 24278430,
    },
    GPv2Settlement: {
      chain: "mainnet",
      abi: GPv2SettlementAbi,
      address: GPV2_SETTLEMENT_ADDRESS,
      startBlock: 24278415,
      endBlock: 24278430,
    },
  },
});
