#!/usr/bin/env node
/**
 * Deployment Verification & Operational Health Check Script
 * Usage: node scripts/verify-deployment.mjs [base_url]
 */

const baseUrl = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, '');

async function verify() {
  console.log(`Verifying ProInspect Bookings at ${baseUrl}...`);

  const healthResp = await fetch(`${baseUrl}/api/health`);
  if (!healthResp.ok) {
    throw new Error(`Health check failed with HTTP ${healthResp.status}`);
  }
  const health = await healthResp.json();
  console.log('Health:', JSON.stringify(health, null, 2));

  if (health.timezone !== 'Australia/Perth' || health.currency !== 'AUD') {
    throw new Error('Timezone/Currency invariant check failed.');
  }

  const svcResp = await fetch(`${baseUrl}/api/services`);
  if (!svcResp.ok) {
    throw new Error(`Services catalog check failed with HTTP ${svcResp.status}`);
  }
  const svcData = await svcResp.json();
  console.log(`Verified ${svcData.services?.length || 0} catalog services.`);

  const availResp = await fetch(`${baseUrl}/api/availability`);
  if (!availResp.ok) {
    throw new Error(`Availability check failed with HTTP ${availResp.status}`);
  }
  const availData = await availResp.json();
  console.log(`Verified ${availData.slots?.length || 0} Perth availability windows.`);

  if (!health.productionReady) {
    console.warn(
      'WARNING: productionReady is FALSE. Development adapters are active; configure production credentials before live cutover.'
    );
  }
}

verify().catch((err) => {
  console.error('Verification failed:', err.message);
  process.exit(1);
});
