// SPDX-License-Identifier: MIT

import { mintId } from './ids';
import type { CanvasFrameSpec, ExcatDocument, Lane, Sequence } from './types';

export function createEmptyDocument(frame: CanvasFrameSpec, name = 'Sequence 1'): ExcatDocument {
  const seqMint = mintId(1, 'seq');
  const videoMint = mintId(seqMint.nextId, 'lane');
  const audioMint = mintId(videoMint.nextId, 'lane');

  const videoLane: Lane = {
    id: videoMint.id,
    kind: 'video',
    name: 'Video 1',
    muted: false,
    hidden: false,
    locked: false,
  };
  const audioLane: Lane = {
    id: audioMint.id,
    kind: 'audio',
    name: 'Audio 1',
    muted: false,
    hidden: false,
    locked: false,
  };
  const sequence: Sequence = {
    id: seqMint.id,
    name,
    frame,
    laneOrder: [audioLane.id, videoLane.id],
    lanes: { [audioLane.id]: audioLane, [videoLane.id]: videoLane },
    clips: {},
    markers: [],
    magnetic: false,
    linkedAudio: true,
  };

  return {
    schemaVersion: 1,
    nextId: audioMint.nextId,
    activeSequenceId: sequence.id,
    sequenceOrder: [sequence.id],
    sequences: { [sequence.id]: sequence },
    media: {},
  };
}
