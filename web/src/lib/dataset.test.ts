import { expect, test } from 'bun:test';
import { datasetLd } from './dataset';

test('datasetLd names the license Google asks datasets for', () => {
  expect(datasetLd('https://example.com/')).toMatchObject({
    '@type': 'Dataset',
    license: 'https://github.com/flaviaouyang/hackerjobs#license',
  });
});
