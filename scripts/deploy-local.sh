#!/bin/bash
set -e

# Deploy contracts to local Anvil
echo "=== Deploying Tokamak Oracle Network contracts to local Anvil ==="

cd "$(dirname "$0")/../contracts"

# Use first Anvil default account as deployer
DEPLOYER_KEY="0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"

# Deploy
forge script script/Deploy.s.sol \
  --rpc-url http://127.0.0.1:8545 \
  --broadcast \
  --via-ir \
  2>&1 | tee /tmp/deploy-output.txt

echo ""
echo "=== Updating docker/.env with new contract addresses ==="

# Extract addresses from output and update docker/.env
ENV_FILE="../docker/.env"
if [ ! -f "$ENV_FILE" ]; then
    cp "../docker/.env.example" "$ENV_FILE"
fi

extract_addr() {
    grep "$1:" /tmp/deploy-output.txt | awk '{print $NF}'
}

MOCK_TON=$(extract_addr "MockTON")
IDENTITY_REGISTRY=$(extract_addr "IdentityRegistry")
STAKING_MANAGER=$(extract_addr "StakingManager")
ORACLE_REQUEST_MANAGER=$(extract_addr "OracleRequestManager")
ORACLE_BATTLE=$(extract_addr "OracleBattle")
DISPUTE_RESOLUTION=$(extract_addr "DisputeResolution")
LIVENESS_MONITOR=$(extract_addr "LivenessMonitor")
REWARD_POOL=$(extract_addr "RewardPool")
MOCK_CALLBACK_RECEIVER=$(extract_addr "MockCallbackReceiver")

# Update .env file
# Note: MacOS sed -i requires an extension argument, so we use a temp file for portability or handle it carefully
# Here we use a simple approach to rewrite/update the .env
sed -i.bak -e "s/^MOCK_TON=.*/MOCK_TON=$MOCK_TON/" "$ENV_FILE"
sed -i.bak -e "s/^TON_TOKEN=.*/TON_TOKEN=$MOCK_TON/" "$ENV_FILE"
sed -i.bak -e "s/^IDENTITY_REGISTRY=.*/IDENTITY_REGISTRY=$IDENTITY_REGISTRY/" "$ENV_FILE"
sed -i.bak -e "s/^STAKING_MANAGER=.*/STAKING_MANAGER=$STAKING_MANAGER/" "$ENV_FILE"
sed -i.bak -e "s/^ORACLE_REQUEST_MANAGER=.*/ORACLE_REQUEST_MANAGER=$ORACLE_REQUEST_MANAGER/" "$ENV_FILE"
# OracleBattle: add or update
if grep -q '^ORACLE_BATTLE=' "$ENV_FILE"; then
    sed -i.bak -e "s/^ORACLE_BATTLE=.*/ORACLE_BATTLE=$ORACLE_BATTLE/" "$ENV_FILE"
else
    echo "ORACLE_BATTLE=$ORACLE_BATTLE" >> "$ENV_FILE"
fi
sed -i.bak -e "s/^DISPUTE_RESOLUTION=.*/DISPUTE_RESOLUTION=$DISPUTE_RESOLUTION/" "$ENV_FILE"
sed -i.bak -e "s/^LIVENESS_MONITOR=.*/LIVENESS_MONITOR=$LIVENESS_MONITOR/" "$ENV_FILE"
sed -i.bak -e "s/^REWARD_POOL=.*/REWARD_POOL=$REWARD_POOL/" "$ENV_FILE"
sed -i.bak -e "s/^MOCK_CALLBACK_RECEIVER=.*/MOCK_CALLBACK_RECEIVER=$MOCK_CALLBACK_RECEIVER/" "$ENV_FILE"
rm -f "${ENV_FILE}.bak"

echo "Updating $ENV_FILE"
echo ""

# Update dashboard/.env.local as well
DASHBOARD_ENV="../dashboard/.env.local"
if [ -f "$DASHBOARD_ENV" ]; then
    echo "Updating $DASHBOARD_ENV"
    sed -i.bak -e "s/^NEXT_PUBLIC_MOCK_TON=.*/NEXT_PUBLIC_MOCK_TON=$MOCK_TON/" "$DASHBOARD_ENV"
    sed -i.bak -e "s/^NEXT_PUBLIC_IDENTITY_REGISTRY=.*/NEXT_PUBLIC_IDENTITY_REGISTRY=$IDENTITY_REGISTRY/" "$DASHBOARD_ENV"
    sed -i.bak -e "s/^NEXT_PUBLIC_STAKING_MANAGER=.*/NEXT_PUBLIC_STAKING_MANAGER=$STAKING_MANAGER/" "$DASHBOARD_ENV"
    sed -i.bak -e "s/^NEXT_PUBLIC_ORACLE_REQUEST_MANAGER=.*/NEXT_PUBLIC_ORACLE_REQUEST_MANAGER=$ORACLE_REQUEST_MANAGER/" "$DASHBOARD_ENV"
    sed -i.bak -e "s/^NEXT_PUBLIC_DISPUTE_RESOLUTION=.*/NEXT_PUBLIC_DISPUTE_RESOLUTION=$DISPUTE_RESOLUTION/" "$DASHBOARD_ENV"
    sed -i.bak -e "s/^NEXT_PUBLIC_LIVENESS_MONITOR=.*/NEXT_PUBLIC_LIVENESS_MONITOR=$LIVENESS_MONITOR/" "$DASHBOARD_ENV"
    sed -i.bak -e "s/^NEXT_PUBLIC_REWARD_POOL=.*/NEXT_PUBLIC_REWARD_POOL=$REWARD_POOL/" "$DASHBOARD_ENV"
    sed -i.bak -e "s/^NEXT_PUBLIC_MOCK_CALLBACK_RECEIVER=.*/NEXT_PUBLIC_MOCK_CALLBACK_RECEIVER=$MOCK_CALLBACK_RECEIVER/" "$DASHBOARD_ENV"
    # OracleBattle: add or update
    if grep -q '^NEXT_PUBLIC_ORACLE_BATTLE=' "$DASHBOARD_ENV"; then
        sed -i.bak -e "s/^NEXT_PUBLIC_ORACLE_BATTLE=.*/NEXT_PUBLIC_ORACLE_BATTLE=$ORACLE_BATTLE/" "$DASHBOARD_ENV"
    else
        echo "NEXT_PUBLIC_ORACLE_BATTLE=$ORACLE_BATTLE" >> "$DASHBOARD_ENV"
    fi
    rm -f "${DASHBOARD_ENV}.bak"
fi

echo "=== Deployment complete ==="
