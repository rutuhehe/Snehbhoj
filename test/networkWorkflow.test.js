import test from 'node:test';
import assert from 'node:assert/strict';
import { mockDb } from '../src/services/mockDb.js';

const suffix = `${process.pid}-${Date.now()}`;

async function createLocation(name, type) {
  return mockDb.locations.create({
    name: `${name} ${suffix}`,
    type,
    x: 120,
    y: 120,
    latitude: 19.02,
    longitude: 72.85,
  });
}

test('customer addresses are added to the active location list immediately while collector reports remain reviewable', async () => {
  const home = await createLocation('Workflow home', 'HOME');
  const submissionPayload = {
    submitted_by: `customer-${suffix}`,
    submission_type: 'ADDRESS',
    name: `Verified home ${suffix}`,
    location_type: 'HOME',
    address: '12 Test Road, Mumbai',
    latitude: 19.03,
    longitude: 72.86,
  };
  await assert.rejects(
    mockDb.locations.createCustomerAddress({ ...submissionPayload, latitude: '', longitude: '' }),
    /Greater Mumbai/i,
  );
  const addedLocation = await mockDb.locations.createCustomerAddress(submissionPayload);
  const availableLocation = (await mockDb.locations.list()).find((location) => location.id === addedLocation.id);
  assert.equal(availableLocation.address, submissionPayload.address);
  assert.equal(availableLocation.latitude, submissionPayload.latitude);
  assert.equal(availableLocation.longitude, submissionPayload.longitude);
  assert.equal((await mockDb.submissions.list()).some((submission) => submission.name === submissionPayload.name), false);
  await assert.rejects(mockDb.locations.createCustomerAddress(submissionPayload), /already exists/i);

  const station = await createLocation('Workflow station', 'STATION');
  const edge = await mockDb.edges.create({
    from_id: home.id,
    to_id: station.id,
    time_min: 5,
    mode: 'TRAIN',
  });
  const report = await mockDb.submissions.create({
    submitted_by: `collector-${suffix}`,
    submission_type: 'INACCESSIBLE_CONNECTION',
    connection_id: edge.id,
    details: 'Temporary access closure',
  });
  await mockDb.submissions.review(report.id, 'APPROVED', { reviewerId: `admin-${suffix}` });
  assert.equal((await mockDb.edges.list()).find((item) => item.id === edge.id).blocked, true);
});

test('delivery progress is sequential and active assignments respect capacity', async () => {
  const home = await createLocation('Delivery home', 'HOME');
  const office = await createLocation('Delivery office', 'OFFICE');
  const collector = await mockDb.collectors.create({
    name: `Workflow collector ${suffix}`,
    capacity: 1,
    start_location_id: home.id,
    status: 'ACTIVE',
  });
  const firstOrder = await mockDb.tiffins.create({ pickup_id: home.id, dest_id: office.id, deadline_min: 60 });
  const secondOrder = await mockDb.tiffins.create({ pickup_id: home.id, dest_id: office.id, deadline_min: 60 });

  await mockDb.tiffins.update(firstOrder.id, { collector_id: collector.id, status: 'ASSIGNED' });
  await assert.rejects(
    mockDb.tiffins.update(secondOrder.id, { collector_id: collector.id, status: 'ASSIGNED' }),
    /capacity/i,
  );
  await assert.rejects(mockDb.tiffins.update(firstOrder.id, { status: 'IN_TRANSIT' }), /one delivery step/i);

  await mockDb.tiffins.update(firstOrder.id, { status: 'PICKED_UP' });
  await mockDb.tiffins.update(firstOrder.id, { status: 'IN_TRANSIT' });
  await mockDb.tiffins.update(firstOrder.id, { status: 'DELIVERED' });
  assert.equal((await mockDb.tiffins.list()).find((order) => order.id === firstOrder.id).status, 'DELIVERED');
  assert.deepEqual(
    (await mockDb.tiffins.events(firstOrder.id)).map((event) => event.to_status),
    ['PENDING', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'],
  );
});
