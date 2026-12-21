import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { documentBucket } from '../../apps/platform/node/google/storage.mjs';

function fakeBucket() {
  const objects = new Map();
  const reads = [];
  return {
    reads,
    file(name, options = {}) {
      return {
        async getMetadata() {
          if (!objects.has(name)) throw Object.assign(new Error('missing'), { code: 404 });
          const item = objects.get(name);
          return [{ size: String(item.content.length), etag: item.etag,
            generation: item.generation, timeCreated: '2026-12-20T00:00:00.000Z',
            contentType: item.metadata.contentType, metadata: item.metadata.metadata }];
        },
        async save(content, { metadata }) {
          objects.set(name, { content: Buffer.from(content), metadata,
            etag: 'synthetic-etag', generation: '12345' });
        },
        createReadStream() {
          reads.push({ name, generation: options.generation });
          const value = objects.get(name);
          if (!value || options.generation !== value.generation)
            throw new Error('Unpinned or stale document generation');
          return Readable.from([value.content]);
        },
        async delete({ ignoreNotFound }) {
          if (!ignoreNotFound && !objects.has(name)) throw Error('missing');
          objects.delete(name);
        },
      };
    },
  };
}

test('Google Storage reads are pinned to the verified immutable object generation', async () => {
  const storage = fakeBucket();
  const documents = documentBucket(storage);
  assert.equal(await documents.get('restricted/missing.pdf'), null);
  await documents.put('restricted/fixture.pdf', '%PDF-synthetic', {
    httpMetadata: { contentType: 'application/pdf' },
    customMetadata: { classification: 'restricted' },
  });
  const document = await documents.get('restricted/fixture.pdf');
  assert.equal(document.version, '12345');
  assert.equal(document.httpMetadata.contentType, 'application/pdf');
  assert.equal(document.customMetadata.classification, 'restricted');
  assert.equal(await document.text(), '%PDF-synthetic');
  assert.deepEqual(storage.reads, [{ name: 'restricted/fixture.pdf', generation: '12345' }]);
  await documents.delete('restricted/fixture.pdf');
  assert.equal(await documents.head('restricted/fixture.pdf'), null);
});
