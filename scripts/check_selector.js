import { keccak256, toBytes } from 'viem';
const selector = keccak256(toBytes('createRequest(string,bytes32,uint256,uint256,uint256,uint256)')).slice(0, 10);
console.log(selector);
