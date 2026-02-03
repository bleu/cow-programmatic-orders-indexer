import { createConfig } from "ponder";

import { ComposableCowAbi } from "./abis/ComposableCowAbi";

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
      address: "0xfdaFc9d1902f4e0b84f65F49f244b32b31013b74",
      startBlock: 17883049,
      endBlock: 24278430,
    },
  },
});
