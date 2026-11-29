/**
 * MetroPulse — Automated Sanity & Unit Tests
 * Tests data modeling, status determination, traffic correlation, and edge cases.
 */

import { TransitDataService } from './js/transitDataService.js';

console.log('Running MetroPulse Data Layer Sanity Checks...\n');

const service = new TransitDataService({ defaultRouteId: 'route-222l' });
const state = service.getCurrentState();

console.log(`[PASS] Route 222L Loaded: "${state.route.longName}"`);
console.log(`[PASS] Segments: ${state.segments.length}, Stops: ${state.stops.length}, Buses: ${state.buses.length}`);

// Verify Late Status & Delay Cause Correlation
const lateBus = state.buses.find(b => b.lateAnalysis.isLate);
if (lateBus) {
  console.log(`[PASS] Late Bus Identified: #${lateBus.fleetNumber} (${lateBus.lateAnalysis.statusLabel})`);
  console.log(`       Correlated Traffic Cause: "${lateBus.lateAnalysis.likelyReason}"`);
  if (!lateBus.lateAnalysis.likelyReason) {
    throw new Error('Late bus missing traffic cause correlation!');
  }
} else {
  throw new Error('Expected at least one late bus on Route 222L!');
}

// Verify Edge Case 1: Route with 0 active buses (Route 88-N Night Owl)
service.selectRoute('route-88-n');
const r88 = service.getCurrentState();
if (r88.buses.length === 0) {
  console.log('[PASS] Edge Case 1: Route 88-N handled with 0 active buses (No crash)');
} else {
  throw new Error('Route 88-N was expected to have 0 active buses.');
}

// Verify Edge Case 2: Route with 0 traffic incidents (Pushpak Airport Liner 280-AJ)
service.selectRoute('route-280-aj');
const r280 = service.getCurrentState();
if (r280.incidents.length === 0 && r280.segments.every(s => s.congestionLevel === 'free-flowing')) {
  console.log('[PASS] Edge Case 2: Route 280-AJ handled with 0 incidents / all clear traffic (No crash)');
} else {
  throw new Error('Route 280-AJ was expected to have 0 incidents and free-flowing segments.');
}

// Verify Simulation Step
service._simulateStep();
console.log('[PASS] Simulation step calculated smoothly.');

console.log('\nAll sanity checks passed successfully!');
process.exit(0);
