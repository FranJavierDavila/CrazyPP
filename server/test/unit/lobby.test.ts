import test from 'node:test';
import assert from 'node:assert/strict';
import { CODE_CHARS, CODE_LENGTH } from '../../../shared/src/constants.js';
import { parseClientControlMsg, sanitizeName, sanitizeRoomCode } from '../../../shared/src/lobby.js';

test('lobby: sanitización de códigos y nombres', () => {
  assert.equal(CODE_CHARS.includes('0'), false);
  assert.equal(CODE_CHARS.includes('O'), false);
  assert.equal(CODE_CHARS.includes('1'), false);
  assert.equal(CODE_CHARS.includes('I'), false);
  assert.equal(CODE_CHARS.includes('L'), false);
  assert.equal(CODE_LENGTH, 5);

  assert.equal(sanitizeRoomCode(' ab2c9 '), 'AB2C9');
  assert.equal(sanitizeRoomCode('AB0C9'), '');
  assert.equal(sanitizeRoomCode('ABCD'), '');
  assert.equal(sanitizeName('  <Jugador_123456>  '), 'Jugador_1234');
});

test('lobby: parseClientControlMsg valida y rechaza payloads inválidos', () => {
  assert.equal(parseClientControlMsg('no-json'), null);
  assert.equal(parseClientControlMsg('{}'), null);
  assert.equal(parseClientControlMsg(JSON.stringify({ t: 'room.join', code: 'BAD!' })), null);

  const okCreate = parseClientControlMsg(
    JSON.stringify({ t: 'room.create', mode: 'team', md: 'match', vis: 'pub', teamCfg: { rotationPolicy: 'relay', tableCount: 2 } }),
  );
  assert.ok(okCreate && okCreate.t === 'room.create');
  assert.equal(okCreate.mode, 'team');
  assert.equal(okCreate.teamCfg?.tableCount, 2);

  const okChat = parseClientControlMsg(JSON.stringify({ t: 'chat', txt: '  hola \x07 mundo  ' }));
  assert.ok(okChat && okChat.t === 'chat');
  assert.equal(okChat.txt, 'hola  mundo');
});
