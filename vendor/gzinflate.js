/*!
 * gzinflate.js — gzip(RFC 1952)·deflate(RFC 1951) 순수 JavaScript 해제기
 *
 * 용도: DecompressionStream 이 없는 브라우저(iOS 16.4 미만 Safari, 구형 Android WebView 등)에서
 *       지도 데이터 b/<코드>/tiles_1000m/*.json.gz 를 열기 위한 대체 해제기.
 *       외부 라이브러리·CDN 의존 없이 이 파일 하나로 동작한다(저장소 동봉).
 *
 * 라이선스: MIT (전문은 ATTRIBUTION.md 참고)
 *   Copyright (c) 2026 barobogi / korea-3d-map-site contributors
 *   이 소프트웨어는 "있는 그대로" 제공되며, 저작권 고지와 이 허가 고지를 포함하는 경우
 *   자유롭게 사용·복제·수정·배포할 수 있다.
 *
 * 구현 범위: stored/fixed/dynamic Huffman 블록, gzip 헤더(FEXTRA·FNAME·FCOMMENT·FHCRC)와
 *   CRC32·ISIZE 검증, 여러 멤버로 이어진 gzip. ES5 문법만 사용한다(구형 WebView 호환).
 *   사용법: var bytes = GZInflate.gunzip(new Uint8Array(arrayBuffer));  // Uint8Array
 */
(function (global) {
  'use strict';

  /* RFC 1951 3.2.5 — 길이/거리 코드 표 */
  var LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59,
               67, 83, 99, 115, 131, 163, 195, 227, 258];
  var LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3,
              4, 4, 4, 4, 5, 5, 5, 5, 0];
  var DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769,
               1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  var DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8,
              9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  var CLORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

  /* CRC32 (RFC 1952 8) */
  var CRC = (function () {
    var t = [], c, i, k;
    for (i = 0; i < 256; i++) {
      c = i;
      for (k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(buf, start, end) {
    var c = 0xFFFFFFFF, i;
    for (i = start; i < end; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /* 비트 리더: deflate 는 LSB 부터 읽는다. */
  function Bits(buf, pos) {
    this.b = buf;
    this.p = pos || 0;
    this.v = 0;
    this.n = 0;
  }

  Bits.prototype.bits = function (k) {
    var v = this.v, n = this.n, p = this.p, b = this.b;
    while (n < k) {
      if (p >= b.length) throw new Error('gz: 데이터가 예상보다 일찍 끝났습니다');
      v |= b[p++] << n;
      n += 8;
    }
    this.v = v >>> k;
    this.n = n - k;
    this.p = p;
    return v & ((1 << k) - 1);
  };

  Bits.prototype.bit = function () {
    return this.bits(1);
  };

  /* 소비하지 않고 k비트를 들여다본다(끝에 닿으면 -1). */
  Bits.prototype.peek = function (k) {
    var v = this.v, n = this.n, p = this.p, b = this.b;
    while (n < k) {
      if (p >= b.length) return -1;
      v |= b[p++] << n;
      n += 8;
    }
    return v & ((1 << k) - 1);
  };

  /* 바이트 경계로 이동(저장 블록 앞) */
  Bits.prototype.align = function () {
    this.v = 0;
    this.n = 0;
  };

  Bits.prototype.byte = function () {
    if (!this.n) {
      if (this.p >= this.b.length) throw new Error('gz: 데이터가 예상보다 일찍 끝났습니다');
      return this.b[this.p++];
    }
    return this.bits(8);
  };

  /* canonical Huffman 복호표 (RFC 1951 3.2.2) */
  function Huff(lens, n) {
    var counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    var i, sum = 0;
    for (i = 0; i < n; i++) counts[lens[i]]++;
    counts[0] = 0;
    var start = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (i = 1; i < 16; i++) { start[i] = sum; sum += counts[i]; }
    var symbols = new Array(sum);
    for (i = 0; i < n; i++) {
      if (lens[i]) symbols[start[lens[i]]++] = i;
    }
    this.c = counts;
    this.s = symbols;
    this.t = sum ? buildFast(counts, symbols, 9) : null;
  }

  /* 9비트 선두 표: 짧은 코드는 한 번에 풀고, 긴 코드는 비트 단위로 내려간다. */
  function buildFast(counts, symbols, bits) {
    var size = 1 << bits, table = new Int32Array(size), index = 0, code = 0;
    for (var len = 1; len <= bits; len++) {
      for (var i = 0; i < counts[len]; i++) {
        var sym = symbols[index + i];
        var c = reverseBits(code + i, len);
        var e = ((len << 16) | sym) + 1;
        for (var j = c; j < size; j += (1 << len)) table[j] = e;
      }
      index += counts[len];
      code = (code + counts[len]) << 1;
    }
    return table;
  }

  function reverseBits(c, len) {
    var r = 0;
    for (var i = 0; i < len; i++) { r = (r << 1) | (c & 1); c >>>= 1; }
    return r;
  }

  function decode(br, h) {
    var table = h.t, packed;
    if (table) {
      var p = br.peek(9);
      if (p >= 0) {
        packed = table[p];
        if (packed) {
          packed--;
          br.bits(packed >>> 16);
          return packed & 0xFFFF;
        }
      }
    }
    var code = 0, first = 0, index = 0, counts = h.c;
    for (var len = 1; len < 16; len++) {
      code |= br.bit();
      var count = counts[len];
      if (code - first < count) return h.s[index + (code - first)];
      index += count;
      first = (first + count) << 1;
      code <<= 1;
    }
    throw new Error('gz: 허프만 코드가 잘못되었습니다');
  }

  /* 출력 버퍼 */
  function Out(size) {
    this.d = new Uint8Array(size > 0 ? size : 65536);
    this.n = 0;
  }

  Out.prototype.reserve = function (extra) {
    var need = this.n + extra;
    if (need <= this.d.length) return;
    var size = this.d.length;
    while (size < need) size *= 2;
    var nd = new Uint8Array(size);
    nd.set(this.d.subarray(0, this.n));
    this.d = nd;
  };

  Out.prototype.put = function (byte) {
    if (this.n >= this.d.length) this.reserve(1);
    this.d[this.n++] = byte;
  };

  Out.prototype.copy = function (dist, len) {
    if (dist > this.n) throw new Error('gz: 거리 코드가 출력 범위를 벗어났습니다');
    this.reserve(len);
    var d = this.d, n = this.n, from = n - dist, i;
    for (i = 0; i < len; i++) d[n + i] = d[from + i];
    this.n = n + len;
  };

  var FIX_L = null, FIX_D = null;

  function fixedTables() {
    if (FIX_L) return;
    var l = new Array(288), d = new Array(30), i;
    for (i = 0; i < 144; i++) l[i] = 8;
    for (; i < 256; i++) l[i] = 9;
    for (; i < 280; i++) l[i] = 7;
    for (; i < 288; i++) l[i] = 8;
    for (i = 0; i < 30; i++) d[i] = 5;
    FIX_L = new Huff(l, 288);
    FIX_D = new Huff(d, 30);
  }

  /* 동적 Huffman 블록의 코드 길이 읽기 (RFC 1951 3.2.7) */
  function readDynamic(br) {
    var nlen = br.bits(5) + 257;
    var ndist = br.bits(5) + 1;
    var ncode = br.bits(4) + 4;
    if (nlen > 286 || ndist > 30) throw new Error('gz: 코드 개수가 잘못되었습니다');
    var cl = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], i;
    for (i = 0; i < ncode; i++) cl[CLORDER[i]] = br.bits(3);
    var lencode = new Huff(cl, 19);
    var all = new Array(nlen + ndist);
    var n = 0;
    while (n < nlen + ndist) {
      var sym = decode(br, lencode), rep, val = 0;
      if (sym < 16) { all[n++] = sym; continue; }
      if (sym === 16) {
        if (!n) throw new Error('gz: 반복할 코드 길이가 없습니다');
        val = all[n - 1];
        rep = 3 + br.bits(2);
      } else if (sym === 17) {
        rep = 3 + br.bits(3);
      } else {
        rep = 11 + br.bits(7);
      }
      if (n + rep > nlen + ndist) throw new Error('gz: 코드 길이가 넘칩니다');
      while (rep--) all[n++] = val;
    }
    return {
      lit: new Huff(all.slice(0, nlen), nlen),
      dist: new Huff(all.slice(nlen), ndist)
    };
  }

  function inflate(br, out) {
    var last = 0;
    while (!last) {
      last = br.bits(1);
      var type = br.bits(2);
      if (type === 0) {
        /* 저장 블록 */
        br.align();
        var len = br.bits(16), nlen = br.bits(16);
        if (((len ^ 0xFFFF) & 0xFFFF) !== nlen) throw new Error('gz: 저장 블록 길이가 맞지 않습니다');
        out.reserve(len);
        for (var i = 0; i < len; i++) out.d[out.n++] = br.byte();
      } else if (type === 1 || type === 2) {
        var lit, dist;
        if (type === 1) { fixedTables(); lit = FIX_L; dist = FIX_D; }
        else { var t = readDynamic(br); lit = t.lit; dist = t.dist; }
        for (;;) {
          var sym = decode(br, lit);
          if (sym < 256) { out.put(sym); continue; }
          if (sym === 256) break;
          sym -= 257;
          if (sym >= 29) throw new Error('gz: 길이 코드가 잘못되었습니다');
          var length = LBASE[sym] + br.bits(LEXT[sym]);
          var dsym = decode(br, dist);
          if (dsym >= 30) throw new Error('gz: 거리 코드가 잘못되었습니다');
          out.copy(DBASE[dsym] + br.bits(DEXT[dsym]), length);
        }
      } else {
        throw new Error('gz: 알 수 없는 블록 형식입니다');
      }
    }
  }

  function u32(b, p) {
    return (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0;
  }

  /* gzip 한 멤버 해제: [pos, 끝) 을 out 에 이어 붙이고 다음 멤버 시작 위치를 돌려준다. */
  function member(u8, pos, out) {
    if (u8[pos] !== 0x1f || u8[pos + 1] !== 0x8b) throw new Error('gz: gzip 형식이 아닙니다');
    if (u8[pos + 2] !== 8) throw new Error('gz: 지원하지 않는 압축 방식입니다');
    var flg = u8[pos + 3];
    var q = pos + 10;
    if (q > u8.length) throw new Error('gz: 헤더가 잘렸습니다');
    if (flg & 4) { q += 2 + (u8[q] | (u8[q + 1] << 8)); }           /* FEXTRA */
    if (flg & 8) { while (q < u8.length && u8[q]) q++; q++; }        /* FNAME */
    if (flg & 16) { while (q < u8.length && u8[q]) q++; q++; }       /* FCOMMENT */
    if (flg & 2) { q += 2; }                                         /* FHCRC */
    var start = out.n;
    var br = new Bits(u8, q);
    inflate(br, out);
    var end = br.p;
    if (end + 8 > u8.length) throw new Error('gz: 꼬리(CRC·크기)가 잘렸습니다');
    var crc = u32(u8, end), size = u32(u8, end + 4);
    if (crc32(out.d, start, out.n) !== crc) throw new Error('gz: CRC32 검증에 실패했습니다');
    if (((out.n - start) >>> 0) !== size) throw new Error('gz: 원본 크기 검증에 실패했습니다');
    return end + 8;
  }

  function toBytes(src) {
    if (typeof Uint8Array !== 'undefined' && src instanceof Uint8Array) return src;
    if (typeof ArrayBuffer !== 'undefined' && src instanceof ArrayBuffer) return new Uint8Array(src);
    return new Uint8Array(src);
  }

  function gunzip(src) {
    var u8 = toBytes(src);
    if (u8.length < 18) throw new Error('gz: 데이터가 너무 짧습니다');
    /* 마지막 4바이트가 ISIZE 라 미리 잡아 두면 재할당이 줄어든다. */
    var guess = u32(u8, u8.length - 4) + 64;
    if (guess < 1024 || guess > u8.length * 400) guess = u8.length * 6;
    var out = new Out(guess);
    var pos = 0;
    while (pos < u8.length) {
      if (u8[pos] === 0x1f && u8[pos + 1] === 0x8b) {
        pos = member(u8, pos, out);
      } else if (u8[pos] === 0 && pos > 0) {
        break; /* 뒤쪽 0 패딩 허용 */
      } else {
        throw new Error('gz: gzip 형식이 아닙니다');
      }
    }
    return out.d.subarray(0, out.n);
  }

  /* 헤더 없는 raw deflate (RFC 1951) — 검증·테스트용 */
  function inflateRaw(src) {
    var u8 = toBytes(src);
    var out = new Out(u8.length * 6);
    inflate(new Bits(u8, 0), out);
    return out.d.subarray(0, out.n);
  }

  function isGzip(src) {
    var u8 = toBytes(src);
    return u8.length > 2 && u8[0] === 0x1f && u8[1] === 0x8b;
  }

  global.GZInflate = {
    version: '1.0.0',
    gunzip: gunzip,
    inflateRaw: inflateRaw,
    isGzip: isGzip,
    crc32: crc32
  };
})(typeof window !== 'undefined' ? window : this);
