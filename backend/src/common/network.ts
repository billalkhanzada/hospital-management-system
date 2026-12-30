import { BlockList, isIPv6 } from "node:net";

const privateNetworks = new BlockList();
for (const [address, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16], ["224.0.0.0", 3]] as const) privateNetworks.addSubnet(address, bits);
for (const [address, bits] of [["::", 127], ["fc00::", 7], ["fe80::", 10], ["::ffff:0:0", 96]] as const) privateNetworks.addSubnet(address, bits, "ipv6");

// True for addresses inside a private network, which the server must not contact for somebody else.
export const isPrivateAddress = (address: string): boolean => privateNetworks.check(address, isIPv6(address) ? "ipv6" : "ipv4");
