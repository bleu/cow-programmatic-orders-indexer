import { mainnet } from "viem/chains";
import { ViemAdapter } from "@cowprotocol/sdk-viem-adapter";
import { createPublicClient, http } from "viem";

const transport = http(process.env.MAINNET_RPC_URL);
const provider = createPublicClient({ chain: mainnet, transport });
export const ADAPTER = new ViemAdapter({ provider });
