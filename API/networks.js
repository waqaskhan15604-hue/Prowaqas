const crypto = require("crypto");

const TIMEOUT = 15000;

async function fetchJSON(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });

    const text = await response.text();

    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`Invalid JSON response: ${text.slice(0, 150)}`);
    }

    if (!response.ok) {
      throw new Error(
        `HTTP ${response.status}: ${JSON.stringify(data).slice(0, 200)}`
      );
    }

    return data;
  } finally {
    clearTimeout(timer);
  }
}

function sign(query, secret) {
  return crypto
    .createHmac("sha256", secret)
    .update(query)
    .digest("hex");
}

function normalizeNetworks(rows, exchange) {
  if (!Array.isArray(rows)) return [];

  return rows.map((coin) => {
    const coinName =
      coin.coin ||
      coin.currency ||
      coin.symbol ||
      coin.asset ||
      coin.name ||
      "";

    let networks =
      coin.networkList ||
      coin.networks ||
      coin.chains ||
      coin.chainList ||
      coin.chain ||
      [];

    if (!Array.isArray(networks)) {
      networks = networks ? [networks] : [];
    }

    return {
      coin: String(coinName).toUpperCase(),
      networks: networks.map((net) => {
        const networkName =
          net.network ||
          net.chain ||
          net.chainName ||
          net.netWork ||
          net.name ||
          net.id ||
          "";

        return {
          network: String(networkName).toUpperCase(),

          deposit:
            net.depositEnable ??
            net.deposit ??
            net.depositStatus ??
            net.canDeposit ??
            false,

          withdraw:
            net.withdrawEnable ??
            net.withdraw ??
            net.withdrawStatus ??
            net.canWithdraw ??
            false,

          fee:
            net.withdrawFee ??
            net.withdraw_fee ??
            net.fee ??
            net.withdrawalFee ??
            null,

          minWithdraw:
            net.withdrawMin ??
            net.minWithdraw ??
            net.minWithdrawAmount ??
            net.minimumWithdraw ??
            null,
        };
      }),
    };
  }).filter((coin) => coin.coin && coin.networks.length > 0);
}

async function getBinanceNetworks() {
  const key = process.env.BINANCE_API_KEY;
  const secret = process.env.BINANCE_API_SECRET;

  if (!key || !secret) {
    throw new Error("Binance API credentials are missing");
  }

  const params = new URLSearchParams({
    timestamp: Date.now().toString(),
    recvWindow: "10000",
  });

  const signature = sign(params.toString(), secret);

  const url =
    "https://api.binance.com/sapi/v1/capital/config/getall?" +
    params.toString() +
    "&signature=" +
    signature;

  const data = await fetchJSON(url, {
    headers: {
      "X-MBX-APIKEY": key,
    },
  });

  return normalizeNetworks(data, "Binance");
}

async function getMexcNetworks() {
  const key = process.env.MEXC_API_KEY;
  const secret = process.env.MEXC_API_SECRET;

  if (!key || !secret) {
    throw new Error("MEXC API credentials are missing");
  }

  const params = new URLSearchParams({
    timestamp: Date.now().toString(),
    recvWindow: "10000",
  });

  const signature = sign(params.toString(), secret);

  const url =
    "https://api.mexc.com/api/v3/capital/config/getall?" +
    params.toString() +
    "&signature=" +
    signature;

  const data = await fetchJSON(url, {
    headers: {
      "X-MEXC-APIKEY": key,
    },
  });

  const rows = Array.isArray(data)
    ? data
    : data.data || data.coins || [];

  return normalizeNetworks(rows, "MEXC");
}

async function getWeexNetworks() {
  const data = await fetchJSON(
    "https://api-spot.weex.com/api/v3/coins"
  );

  const rows = Array.isArray(data)
    ? data
    : data.data || data.result || data.coins || [];

  return normalizeNetworks(rows, "WEEX");
}

async function getBitgetNetworks() {
  const data = await fetchJSON(
    "https://api.bitget.com/api/v3/market/coins"
  );

  const rows = Array.isArray(data)
    ? data
    : data.data || data.result || data.coins || [];

  return normalizeNetworks(rows, "Bitget");
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Method not allowed",
    });
  }

  const results = {};
  const errors = {};

  const exchanges = [
    ["Binance", getBinanceNetworks],
    ["MEXC", getMexcNetworks],
    ["WEEX", getWeexNetworks],
    ["Bitget", getBitgetNetworks],
  ];

  await Promise.all(
    exchanges.map(async ([name, fetchNetworks]) => {
      try {
        results[name] = await fetchNetworks();
      } catch (error) {
        results[name] = [];
        errors[name] = error.message || "Network request failed";
      }
    })
  );

  return res.status(200).json({
    success: Object.keys(errors).length === 0,
    Binance: results.Binance,
    MEXC: results.MEXC,
    WEEX: results.WEEX,
    Bitget: results.Bitget,
    errors,
    updatedAt: new Date().toISOString(),
  });
};
