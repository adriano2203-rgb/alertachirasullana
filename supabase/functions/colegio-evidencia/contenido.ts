const ascii = new TextDecoder();

function hasText(bytes: Uint8Array,offset: number,value: string) {
  return ascii.decode(bytes.subarray(offset,offset+value.length)) === value;
}

function isXlsx(bytes: Uint8Array,view: DataView) {
  if (view.getUint32(0,true)!==0x04034b50) return false;
  let end=bytes.length-22;
  const minimum=Math.max(0,end-65535);
  while (end>=minimum && (view.getUint32(end,true)!==0x06054b50 ||
    end+22+view.getUint16(end+20,true)!==bytes.length)) end--;
  if (end<minimum || view.getUint32(end+4,true)!==0) return false;
  const count=view.getUint16(end+10,true);
  const directory=view.getUint32(end+16,true);
  let offset=directory;
  if (!count || count>2000 || count!==view.getUint16(end+8,true) ||
      offset+view.getUint32(end+12,true)!==end) return false;
  const names=new Set<string>();
  let expanded=0;
  for (let entry=0;entry<count;entry++) {
    if (offset+46>end || view.getUint32(offset,true)!==0x02014b50) return false;
    const size=view.getUint16(offset+28,true);
    const compressed=view.getUint32(offset+20,true);
    const local=view.getUint32(offset+42,true);
    const method=view.getUint16(offset+10,true);
    const next=offset+46+size+view.getUint16(offset+30,true)+view.getUint16(offset+32,true);
    if (next>end || !size || (view.getUint16(offset+8,true)&1)!==0 ||
        (method!==0 && method!==8) || local+30>directory || view.getUint32(local,true)!==0x04034b50) return false;
    const name=ascii.decode(bytes.subarray(offset+46,offset+46+size));
    if (name.startsWith('/') || name.includes('\\') || name.split('/').includes('..') ||
        /\/(?:vbaProject|activeX|embeddings|externalLinks)(?:[./]|$)/i.test(name) || names.has(name) ||
        view.getUint16(local+26,true)!==size || !hasText(bytes,local+30,name) ||
        local+30+size+view.getUint16(local+28,true)+compressed>directory) return false;
    names.add(name);
    expanded+=view.getUint32(offset+24,true);
    if (expanded>150*1024*1024) return false;
    offset=next;
  }
  return offset===end && names.has('[Content_Types].xml') && names.has('_rels/.rels') &&
    names.has('xl/workbook.xml') && [...names].some(name=>/^xl\/worksheets\/[^/]+\.xml$/.test(name));
}

export function evidenceType(bytes: Uint8Array,extension: string) {
  if (!bytes.length) return null;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const size=bytes.length;
  switch (extension) {
    case 'jpeg':
    case 'jpg':
      return size>=4 && bytes[0]===255 && bytes[1]===216 && bytes[2]===255 &&
        view.getUint16(size-2)===0xffd9 ? 'image/jpeg' : null;
    case 'png':
      return size>=33 && view.getBigUint64(0)===0x89504e470d0a1a0an &&
        view.getUint32(8)===13 && hasText(bytes,12,'IHDR') &&
        hasText(bytes,size-8,'IEND') ? 'image/png' : null;
    case 'gif':
      return size>=14 && (hasText(bytes,0,'GIF87a') || hasText(bytes,0,'GIF89a')) &&
        bytes[size-1]===0x3b ? 'image/gif' : null;
    case 'webp':
      return size>=20 && hasText(bytes,0,'RIFF') && view.getUint32(4,true)+8===size &&
        hasText(bytes,8,'WEBP') && ['VP8 ','VP8L','VP8X'].some(tag=>hasText(bytes,12,tag)) ? 'image/webp' : null;
    case 'mp4':
      return size>=16 && hasText(bytes,4,'ftyp') && view.getUint32(0)>=16 &&
        view.getUint32(0)<=size && /^(?:isom|iso[2-9]|mp4[12]|avc1|dash|M4V |MSNV|3gp[456])$/.test(
          ascii.decode(bytes.subarray(8,12))
        ) ? 'video/mp4' : null;
    case 'webm':
      return size>=16 && view.getUint32(0)===0x1a45dfa3 &&
        bytes.subarray(4,64).some((byte,offset)=>byte===0x42 && bytes[offset+5]===0x82 &&
          bytes[offset+6]===0x84 && hasText(bytes,offset+7,'webm')) ? 'video/webm' : null;
    case 'pdf':
      return size>=32 && /^%PDF-[12]\.\d/.test(ascii.decode(bytes.subarray(0,8))) &&
        /startxref\s+\d+\s+%%EOF[\s\0]*$/.test(ascii.decode(bytes.subarray(Math.max(0,size-1024)))) ? 'application/pdf' : null;
    case 'csv':
      try {
        const utf8=new TextDecoder('utf-8',{fatal:true});
        let hasContent=false;
        for (let offset=0;offset<size;offset+=65536) {
          const end=offset+65536;
          const portion=utf8.decode(bytes.subarray(offset,end),{stream:end<size});
          if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(portion) ||
              (!hasContent && /^\s*</.test(portion))) return null;
          hasContent ||= Boolean(portion.trim());
        }
        return hasContent ? 'text/csv' : null;
      } catch { return null; }
    case 'xlsx':
      return size>=22 && isXlsx(bytes,view)
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : null;
    default:
      return null;
  }
}
