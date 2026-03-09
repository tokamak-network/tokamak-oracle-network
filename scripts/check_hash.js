import { keccak256, toHex } from 'viem';
const prompt = '{"preset":"upbit-candle","market":"KRW-BTC","unit":5,"targetTime":"2026-03-08T13:35:00.000Z","instruction":"Fetch the Upbit 5-minute candle data for KRW-BTC closing at 2026-03-08T13:35:00.000Z and return the OHLCV JSON."}';
console.log(keccak256(toHex(prompt)));
