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

test('network address submissions are pending until an administrator approves them', async () => {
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
    mockDb.submissions.create({ ...submissionPayload, latitude: '', longitude: '' }),
    /map location/i,
  );
  const submission = await mockDb.submissions.create(submissionPayload);
  assert.equal(submission.status, 'PENDING');
  assert.equal((await mockDb.locations.list()).some((location) => location.name === submissionPayload.name), false);

  const approvedLocationId = await mockDb.submissions.review(submission.id, 'APPROVED', {
    reviewerId: `admin-${suffix}`,
  });
  const approvedLocation = (await mockDb.locations.list()).find((location) => location.id === approvedLocationId);
  assert.equal(approvedLocation.address, submissionPayload.address);
  assert.equal(approvedLocation.latitude, submissionPayload.latitude);
  assert.equal((await mockDb.submissions.list())[0].status, 'APPROVED');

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
