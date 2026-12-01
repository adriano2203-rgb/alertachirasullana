import assert from 'node:assert/strict';
import {assignable,csv,incidentOptions,recordOptions,roles} from '../connect-modelo.mjs';

assert.equal(Object.keys(roles).length,8);
assert.deepEqual(assignable('salud',false),['ciudadano','investigador','representante_sanitario']);
assert.ok(!assignable('municipal',true).includes('administrador_general'));
assert.ok(assignable('plataforma',true).includes('moderador'));
assert.deepEqual(incidentOptions('validado',false,false),['derivado']);
assert.deepEqual(incidentOptions('validado',true,false),[]);
assert.deepEqual(incidentOptions('recibido',false,true),['pendiente']);
assert.deepEqual(recordOptions.completado,['archivado']);
assert.equal(csv([['=7','"uno"','-1',4]]),'"\'=7","""uno""","\'-1","4"\r\n');
console.log('PASS roles y transiciones del cliente, CSV protegido contra fórmulas');
