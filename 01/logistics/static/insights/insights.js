// @__NO_SIDE_EFFECTS__
function Es(e) {
  const t = /* @__PURE__ */ Object.create(null);
  for (const n of e.split(",")) t[n] = 1;
  return (n) => n in t;
}
const z = {}, bt = [], qe = () => {
}, Ii = () => !1, $n = (e) => e.charCodeAt(0) === 111 && e.charCodeAt(1) === 110 && // uppercase letter
(e.charCodeAt(2) > 122 || e.charCodeAt(2) < 97), Vn = (e) => e.startsWith("onUpdate:"), oe = Object.assign, Os = (e, t) => {
  const n = e.indexOf(t);
  n > -1 && e.splice(n, 1);
}, qr = Object.prototype.hasOwnProperty, L = (e, t) => qr.call(e, t), M = Array.isArray, ot = (e) => an(e) === "[object Map]", Tt = (e) => an(e) === "[object Set]", Gs = (e) => an(e) === "[object Date]", F = (e) => typeof e == "function", Q = (e) => typeof e == "string", ze = (e) => typeof e == "symbol", K = (e) => e !== null && typeof e == "object", ki = (e) => (K(e) || F(e)) && F(e.then) && F(e.catch), Ri = Object.prototype.toString, an = (e) => Ri.call(e), zr = (e) => an(e).slice(8, -1), Fi = (e) => an(e) === "[object Object]", Ps = (e) => Q(e) && e !== "NaN" && e[0] !== "-" && "" + parseInt(e, 10) === e, zt = /* @__PURE__ */ Es(
  // the leading comma is intentional so empty string "" is also included
  ",key,ref,ref_for,ref_key,onVnodeBeforeMount,onVnodeMounted,onVnodeBeforeUpdate,onVnodeUpdated,onVnodeBeforeUnmount,onVnodeUnmounted"
), Ln = (e) => {
  const t = /* @__PURE__ */ Object.create(null);
  return ((n) => t[n] || (t[n] = e(n)));
}, Jr = /-\w/g, Pe = Ln(
  (e) => e.replace(Jr, (t) => t.slice(1).toUpperCase())
), Gr = /\B([A-Z])/g, At = Ln(
  (e) => e.replace(Gr, "-$1").toLowerCase()
), Di = Ln((e) => e.charAt(0).toUpperCase() + e.slice(1)), Qn = Ln(
  (e) => e ? `on${Di(e)}` : ""
), Be = (e, t) => !Object.is(e, t), bn = (e, ...t) => {
  for (let n = 0; n < e.length; n++)
    e[n](...t);
}, Ni = (e, t, n, s = !1) => {
  Object.defineProperty(e, t, {
    configurable: !0,
    enumerable: !1,
    writable: s,
    value: n
  });
}, Hn = (e) => {
  const t = parseFloat(e);
  return isNaN(t) ? e : t;
};
let Ys;
const Un = () => Ys || (Ys = typeof globalThis < "u" ? globalThis : typeof self < "u" ? self : typeof window < "u" ? window : typeof global < "u" ? global : {});
function tn(e) {
  if (M(e)) {
    const t = {};
    for (let n = 0; n < e.length; n++) {
      const s = e[n], i = Q(s) ? Qr(s) : tn(s);
      if (i)
        for (const r in i)
          t[r] = i[r];
    }
    return t;
  } else if (Q(e) || K(e))
    return e;
}
const Yr = /;(?![^(]*\))/g, Zr = /:([^]+)/, Xr = /"(?:[^"\\]|\\[^])*"|'(?:[^'\\]|\\[^])*'|\\[^]|\/\*[^]*?\*\//g;
function Qr(e) {
  const t = {};
  return e.replace(Xr, (n) => n.startsWith("/*") ? "" : n).split(Yr).forEach((n) => {
    if (n) {
      const s = n.split(Zr);
      s.length > 1 && (t[s[0].trim()] = s[1].trim());
    }
  }), t;
}
function Kn(e) {
  let t = "";
  if (Q(e))
    t = e;
  else if (M(e))
    for (let n = 0; n < e.length; n++) {
      const s = Kn(e[n]);
      s && (t += s + " ");
    }
  else if (K(e))
    for (const n in e)
      e[n] && (t += n + " ");
  return t.trim();
}
const el = "itemscope,allowfullscreen,formnovalidate,ismap,nomodule,novalidate,playsinline,readonly", tl = /* @__PURE__ */ Es(el);
function ji(e) {
  return !!e || e === "";
}
function nl(e, t, n) {
  if (e.length !== t.length) return !1;
  let s = !0;
  for (let i = 0; s && i < e.length; i++)
    s = ut(e[i], t[i], n);
  return s;
}
function Zs(e, t, n) {
  if (e.size !== t.size) return !1;
  const s = Array.from(t), i = new Uint8Array(s.length);
  for (const r of e) {
    let l = -1;
    for (let o = 0; o < s.length; o++)
      if (!i[o] && ut(r, s[o], n)) {
        l = o;
        break;
      }
    if (l < 0) return !1;
    i[l] = 1;
  }
  return !0;
}
function sl(e, t, n) {
  let s = ot(e), i = ot(t);
  if (s || i || (s = Tt(e), i = Tt(t), s || i))
    return s && i ? Zs(e, t, n) : !1;
  const r = Object.keys(e).length, l = Object.keys(t).length;
  if (r !== l)
    return !1;
  for (const o in e) {
    const u = e.hasOwnProperty(o), g = t.hasOwnProperty(o);
    if (u && !g || !u && g || !ut(e[o], t[o], n))
      return !1;
  }
  return String(e) === String(t);
}
function Xs(e, t, n, s) {
  n || (n = [/* @__PURE__ */ new Map(), /* @__PURE__ */ new Map()]);
  const [i, r] = n;
  if (i.has(e) || r.has(t))
    return i.get(e) === t && r.get(t) === e;
  i.set(e, t), r.set(t, e);
  const l = s(e, t, n);
  return i.delete(e), r.delete(t), l;
}
function ut(e, t, n) {
  if (e === t) return !0;
  let s = Gs(e), i = Gs(t);
  return s || i ? s && i ? e.getTime() === t.getTime() : !1 : (s = ze(e), i = ze(t), s || i ? e === t : (s = M(e), i = M(t), s || i ? s && i ? Xs(e, t, n, nl) : !1 : (s = K(e), i = K(t), s || i ? !s || !i ? !1 : Xs(e, t, n, sl) : String(e) === String(t))));
}
function il(e, t) {
  return e.findIndex((n) => ut(n, t));
}
const $i = (e) => !!(e && e.__v_isRef === !0), N = (e) => Q(e) ? e : e == null ? "" : M(e) || K(e) && (e.toString === Ri || !F(e.toString)) ? $i(e) ? N(e.value) : JSON.stringify(e, Vi, 2) : String(e), Vi = (e, t) => $i(t) ? Vi(e, t.value) : ot(t) ? {
  [`Map(${t.size})`]: [...t.entries()].reduce(
    (n, [s, i], r) => (n[es(s, r) + " =>"] = i, n),
    {}
  )
} : Tt(t) ? {
  [`Set(${t.size})`]: [...t.values()].map((n) => es(n))
} : ze(t) ? es(t) : K(t) && !M(t) && !Fi(t) ? String(t) : t, es = (e, t = "") => {
  var n;
  return (
    // Symbol.description in es2019+ so we need to cast here to pass
    // the lib: es2016 check
    ze(e) ? `Symbol(${(n = e.description) != null ? n : t})` : e
  );
};
let ie;
class rl {
  // TODO isolatedDeclarations "__v_skip"
  constructor(t = !1) {
    this.detached = t, this._active = !0, this._on = 0, this.effects = [], this.cleanups = [], this._isPaused = !1, this._warnOnRun = !0, this.__v_skip = !0, !t && ie && (ie.active ? (this.parent = ie, this.index = (ie.scopes || (ie.scopes = [])).push(
      this
    ) - 1) : (this._active = !1, this._warnOnRun = !1));
  }
  get active() {
    return this._active;
  }
  pause() {
    if (this._active) {
      this._isPaused = !0;
      let t, n;
      if (this.scopes) {
        const s = this.scopes.slice();
        for (t = 0, n = s.length; t < n; t++)
          s[t].pause();
      }
      for (t = 0, n = this.effects.length; t < n; t++)
        this.effects[t].pause();
    }
  }
  /**
   * Resumes the effect scope, including all child scopes and effects.
   */
  resume() {
    if (this._active && this._isPaused) {
      this._isPaused = !1;
      let t, n;
      if (this.scopes) {
        const i = this.scopes.slice();
        for (t = 0, n = i.length; t < n; t++)
          i[t].resume();
      }
      const s = this.effects.slice();
      for (t = 0, n = s.length; t < n; t++)
        s[t].resume();
    }
  }
  run(t) {
    if (this._active) {
      const n = ie;
      try {
        return ie = this, t();
      } finally {
        ie = n;
      }
    }
  }
  /**
   * This should only be called on non-detached scopes
   * @internal
   */
  on() {
    ++this._on === 1 && (this.prevScope = ie, ie = this);
  }
  /**
   * This should only be called on non-detached scopes
   * @internal
   */
  off() {
    if (this._on > 0 && --this._on === 0) {
      if (ie === this)
        ie = this.prevScope;
      else {
        let t = ie;
        for (; t; ) {
          if (t.prevScope === this) {
            t.prevScope = this.prevScope;
            break;
          }
          t = t.prevScope;
        }
      }
      this.prevScope = void 0;
    }
  }
  stop(t) {
    if (this._active) {
      this._active = !1;
      let n, s;
      for (n = 0, s = this.effects.length; n < s; n++)
        this.effects[n].stop();
      for (this.effects.length = 0, n = 0, s = this.cleanups.length; n < s; n++)
        this.cleanups[n]();
      if (this.cleanups.length = 0, this.scopes) {
        const i = this.scopes.slice();
        for (n = 0, s = i.length; n < s; n++)
          i[n].stop(!0);
        this.scopes.length = 0;
      }
      if (!this.detached && this.parent && !t) {
        const i = this.parent.scopes.pop();
        i && i !== this && (this.parent.scopes[this.index] = i, i.index = this.index);
      }
      this.parent = void 0;
    }
  }
}
function ll() {
  return ie;
}
let G;
const ts = /* @__PURE__ */ new WeakSet();
class Li {
  constructor(t) {
    this.fn = t, this.deps = void 0, this.depsTail = void 0, this.flags = 5, this.next = void 0, this.cleanup = void 0, this.scheduler = void 0, ie && (ie.active ? ie.effects.push(this) : this.flags &= -2);
  }
  pause() {
    this.flags |= 64;
  }
  resume() {
    this.flags & 64 && (this.flags &= -65, ts.has(this) && (ts.delete(this), this.trigger()));
  }
  /**
   * @internal
   */
  notify() {
    this.flags & 2 && !(this.flags & 32) || this.flags & 8 || Ui(this);
  }
  run() {
    if (!(this.flags & 1))
      return this.fn();
    this.flags |= 2, Qs(this), Ki(this);
    const t = G, n = Me;
    G = this, Me = !0;
    try {
      return this.fn();
    } finally {
      Bi(this), G = t, Me = n, this.flags &= -3;
    }
  }
  stop() {
    if (this.flags & 1) {
      for (let t = this.deps; t; t = t.nextDep)
        ks(t);
      this.deps = this.depsTail = void 0, Qs(this), this.onStop && this.onStop(), this.flags &= -2;
    }
  }
  trigger() {
    this.flags & 64 ? ts.add(this) : this.scheduler ? this.scheduler() : this.runIfDirty();
  }
  /**
   * @internal
   */
  runIfDirty() {
    hs(this) && this.run();
  }
  get dirty() {
    return hs(this);
  }
}
let Hi = 0, Jt, Gt;
function Ui(e, t = !1) {
  if (e.flags |= 8, t) {
    e.next = Gt, Gt = e;
    return;
  }
  e.next = Jt, Jt = e;
}
function Ms() {
  Hi++;
}
function Is() {
  if (--Hi > 0)
    return;
  if (Gt) {
    let t = Gt;
    for (Gt = void 0; t; ) {
      const n = t.next;
      t.next = void 0, t.flags &= -9, t = n;
    }
  }
  let e;
  for (; Jt; ) {
    let t = Jt;
    for (Jt = void 0; t; ) {
      const n = t.next;
      if (t.next = void 0, t.flags &= -9, t.flags & 1)
        try {
          t.trigger();
        } catch (s) {
          e || (e = s);
        }
      t = n;
    }
  }
  if (e) throw e;
}
function Ki(e) {
  for (let t = e.deps; t; t = t.nextDep)
    t.version = -1, t.prevActiveLink = t.dep.activeLink, t.dep.activeLink = t;
}
function Bi(e) {
  let t, n = e.depsTail, s = n;
  for (; s; ) {
    const i = s.prevDep;
    s.version === -1 ? (s === n && (n = i), ks(s), ol(s)) : t = s, s.dep.activeLink = s.prevActiveLink, s.prevActiveLink = void 0, s = i;
  }
  e.deps = t, e.depsTail = n;
}
function hs(e) {
  for (let t = e.deps; t; t = t.nextDep)
    if (t.dep.version !== t.version || t.dep.computed && (Wi(t.dep.computed) || t.dep.version !== t.version))
      return !0;
  return !!e._dirty;
}
function Wi(e) {
  if (e.flags & 4 && !(e.flags & 16) || (e.flags &= -17, e.globalVersion === nn) || (e.globalVersion = nn, !e.isSSR && e.flags & 128 && (!e.deps && !e._dirty || !hs(e))))
    return;
  e.flags |= 2;
  const t = e.dep, n = G, s = Me;
  G = e, Me = !0;
  try {
    Ki(e);
    const i = e.fn(e._value);
    (t.version === 0 || Be(i, e._value)) && (e.flags |= 128, e._value = i, t.version++);
  } catch (i) {
    throw t.version++, i;
  } finally {
    G = n, Me = s, Bi(e), e.flags &= -3;
  }
}
function ks(e, t = !1) {
  const { dep: n, prevSub: s, nextSub: i } = e;
  if (s && (s.nextSub = i, e.prevSub = void 0), i && (i.prevSub = s, e.nextSub = void 0), n.subs === e && (n.subs = s, !s && n.computed)) {
    n.computed.flags &= -5;
    for (let r = n.computed.deps; r; r = r.nextDep)
      ks(r, !0);
  }
  !t && !--n.sc && n.map && n.map.delete(n.key);
}
function ol(e) {
  const { prevDep: t, nextDep: n } = e;
  t && (t.nextDep = n, e.prevDep = void 0), n && (n.prevDep = t, e.nextDep = void 0);
}
let Me = !0;
const qi = [];
function Je() {
  qi.push(Me), Me = !1;
}
function Ge() {
  const e = qi.pop();
  Me = e === void 0 ? !0 : e;
}
function Qs(e) {
  const { cleanup: t } = e;
  if (e.cleanup = void 0, t) {
    const n = G;
    G = void 0;
    try {
      t();
    } finally {
      G = n;
    }
  }
}
let nn = 0;
class cl {
  constructor(t, n) {
    this.sub = t, this.dep = n, this.version = n.version, this.nextDep = this.prevDep = this.nextSub = this.prevSub = this.prevActiveLink = void 0;
  }
}
class Rs {
  // TODO isolatedDeclarations "__v_skip"
  constructor(t) {
    this.computed = t, this.version = 0, this.activeLink = void 0, this.subs = void 0, this.map = void 0, this.key = void 0, this.sc = 0, this.__v_skip = !0;
  }
  track(t) {
    if (!G || !Me || G === this.computed)
      return;
    let n = this.activeLink;
    if (n === void 0 || n.sub !== G)
      n = this.activeLink = new cl(G, this), G.deps ? (n.prevDep = G.depsTail, G.depsTail.nextDep = n, G.depsTail = n) : G.deps = G.depsTail = n, zi(n);
    else if (n.version === -1 && (n.version = this.version, n.nextDep)) {
      const s = n.nextDep;
      s.prevDep = n.prevDep, n.prevDep && (n.prevDep.nextDep = s), n.prevDep = G.depsTail, n.nextDep = void 0, G.depsTail.nextDep = n, G.depsTail = n, G.deps === n && (G.deps = s);
    }
    return n;
  }
  trigger(t) {
    this.version++, nn++, this.notify(t);
  }
  notify(t) {
    Ms();
    try {
      for (let n = this.subs; n; n = n.prevSub)
        n.sub.notify() && n.sub.dep.notify();
    } finally {
      Is();
    }
  }
}
function zi(e) {
  if (e.dep.sc++, e.sub.flags & 4) {
    const t = e.dep.computed;
    if (t && !e.dep.subs) {
      t.flags |= 20;
      for (let s = t.deps; s; s = s.nextDep)
        zi(s);
    }
    const n = e.dep.subs;
    n !== e && (e.prevSub = n, n && (n.nextSub = e)), e.dep.subs = e;
  }
}
const gs = /* @__PURE__ */ new WeakMap(), St = /* @__PURE__ */ Symbol(
  ""
), ms = /* @__PURE__ */ Symbol(
  ""
), sn = /* @__PURE__ */ Symbol(
  ""
);
function re(e, t, n) {
  if (Me && G) {
    let s = gs.get(e);
    s || gs.set(e, s = /* @__PURE__ */ new Map());
    let i = s.get(n);
    i || (s.set(n, i = new Rs()), i.map = s, i.key = n), i.track();
  }
}
function tt(e, t, n, s, i, r) {
  const l = gs.get(e);
  if (!l) {
    nn++;
    return;
  }
  const o = (u) => {
    u && u.trigger();
  };
  if (Ms(), t === "clear")
    l.forEach(o);
  else {
    const u = M(e), g = u && Ps(n);
    if (u && n === "length") {
      const f = Number(s);
      l.forEach((y, C) => {
        (C === "length" || C === sn || !ze(C) && C >= f) && o(y);
      });
    } else
      switch ((n !== void 0 || l.has(void 0)) && o(l.get(n)), g && o(l.get(sn)), t) {
        case "add":
          u ? g && o(l.get("length")) : (o(l.get(St)), ot(e) && o(l.get(ms)));
          break;
        case "delete":
          u || (o(l.get(St)), ot(e) && o(l.get(ms)));
          break;
        case "set":
          ot(e) && o(l.get(St));
          break;
      }
  }
  Is();
}
function Pt(e) {
  const t = /* @__PURE__ */ H(e);
  return t === e || (re(t, "iterate", sn), /* @__PURE__ */ Ce(e)) ? t : /* @__PURE__ */ Ye(e) ? /* @__PURE__ */ ct(e) ? t.map((n) => ft(Te(n))) : t.map(ft) : t.map(Te);
}
function Bn(e) {
  return re(e = /* @__PURE__ */ H(e), "iterate", sn), e;
}
function He(e, t) {
  return /* @__PURE__ */ Ye(e) ? ft(/* @__PURE__ */ ct(e) ? Te(t) : t) : Te(t);
}
const ul = {
  __proto__: null,
  [Symbol.iterator]() {
    return ns(this, Symbol.iterator, (e) => He(this, e));
  },
  concat(...e) {
    return Pt(this).concat(
      ...e.map((t) => M(t) ? Pt(t) : t)
    );
  },
  entries() {
    return ns(this, "entries", (e) => (e[1] = He(this, e[1]), e));
  },
  every(e, t) {
    return Xe(this, "every", e, t, void 0, arguments);
  },
  filter(e, t) {
    return Xe(
      this,
      "filter",
      e,
      t,
      (n) => n.map((s) => He(this, s)),
      arguments
    );
  },
  find(e, t) {
    return Xe(
      this,
      "find",
      e,
      t,
      (n) => He(this, n),
      arguments
    );
  },
  findIndex(e, t) {
    return Xe(this, "findIndex", e, t, void 0, arguments);
  },
  findLast(e, t) {
    return Xe(
      this,
      "findLast",
      e,
      t,
      (n) => He(this, n),
      arguments
    );
  },
  findLastIndex(e, t) {
    return Xe(this, "findLastIndex", e, t, void 0, arguments);
  },
  // flat, flatMap could benefit from ARRAY_ITERATE but are not straight-forward to implement
  forEach(e, t) {
    return Xe(this, "forEach", e, t, void 0, arguments);
  },
  includes(...e) {
    return ss(this, "includes", e);
  },
  indexOf(...e) {
    return ss(this, "indexOf", e);
  },
  join(e) {
    return Pt(this).join(e);
  },
  // keys() iterator only reads `length`, no optimization required
  lastIndexOf(...e) {
    return ss(this, "lastIndexOf", e);
  },
  map(e, t) {
    return Xe(this, "map", e, t, void 0, arguments);
  },
  pop() {
    return Lt(this, "pop");
  },
  push(...e) {
    return Lt(this, "push", e);
  },
  reduce(e, ...t) {
    return ti(this, "reduce", e, t);
  },
  reduceRight(e, ...t) {
    return ti(this, "reduceRight", e, t);
  },
  shift() {
    return Lt(this, "shift");
  },
  // slice could use ARRAY_ITERATE but also seems to beg for range tracking
  some(e, t) {
    return Xe(this, "some", e, t, void 0, arguments);
  },
  splice(...e) {
    return Lt(this, "splice", e);
  },
  toReversed() {
    return Pt(this).toReversed();
  },
  toSorted(e) {
    return Pt(this).toSorted(e);
  },
  toSpliced(...e) {
    return Pt(this).toSpliced(...e);
  },
  unshift(...e) {
    return Lt(this, "unshift", e);
  },
  values() {
    return ns(this, "values", (e) => He(this, e));
  }
};
function ns(e, t, n) {
  const s = Bn(e), i = s[t], r = i.call(s);
  if (s !== e && !/* @__PURE__ */ Ce(e)) {
    if (r[Symbol.toStringTag] === "Array Iterator") {
      const l = Object.create(Object.getPrototypeOf(r));
      return l.next = () => ei(r.next(), n), i !== Ji[t] && Object.defineProperties(l, {
        return: {
          get() {
            const o = r.return;
            return typeof o == "function" ? o.bind(r) : o;
          }
        },
        throw: {
          get() {
            const o = r.throw;
            return typeof o == "function" ? o.bind(r) : o;
          }
        }
      }), l;
    }
    r._next = r.next, r.next = () => ei(r._next(), n);
  }
  return r;
}
function ei(e, t) {
  return e.done || (e.value = t(e.value)), e;
}
const Ji = Array.prototype;
function Xe(e, t, n, s, i, r) {
  const l = Bn(e), o = l !== e && !/* @__PURE__ */ Ce(e), u = l[t];
  if (u !== Ji[t]) {
    const y = u.apply(e, r);
    return o ? Te(y) : y;
  }
  let g = n;
  l !== e && (o ? g = function(y, C) {
    return n.call(this, He(e, y), C, e);
  } : n.length > 2 && (g = function(y, C) {
    return n.call(this, y, C, e);
  }));
  const f = u.call(l, g, s);
  return o && i ? i(f) : f;
}
function ti(e, t, n, s) {
  const i = Bn(e), r = i !== e && !/* @__PURE__ */ Ce(e);
  let l = n, o = !1;
  i !== e && (r ? (o = s.length === 0, l = function(g, f, y) {
    return o && (o = !1, g = He(e, g)), n.call(this, g, He(e, f), y, e);
  }) : n.length > 3 && (l = function(g, f, y) {
    return n.call(this, g, f, y, e);
  }));
  const u = i[t](l, ...s);
  return o ? He(e, u) : u;
}
function ss(e, t, n) {
  const s = /* @__PURE__ */ H(e);
  re(s, "iterate", sn);
  const i = s[t](...n);
  return (i === -1 || i === !1) && /* @__PURE__ */ Ns(n[0]) ? (n[0] = /* @__PURE__ */ H(n[0]), s[t](...n)) : i;
}
function Lt(e, t, n = []) {
  Je(), Ms();
  const s = (/* @__PURE__ */ H(e))[t].apply(e, n);
  return Is(), Ge(), s;
}
const fl = /* @__PURE__ */ Es("__proto__,__v_isRef,__isVue"), Gi = new Set(
  /* @__PURE__ */ Object.getOwnPropertyNames(Symbol).filter((e) => e !== "arguments" && e !== "caller").map((e) => Symbol[e]).filter(ze)
);
function al(e) {
  ze(e) || (e = String(e));
  const t = /* @__PURE__ */ H(this);
  return re(t, "has", e), t.hasOwnProperty(e);
}
class Yi {
  constructor(t = !1, n = !1) {
    this._isReadonly = t, this._isShallow = n;
  }
  get(t, n, s) {
    if (n === "__v_skip") return t.__v_skip;
    const i = this._isReadonly, r = this._isShallow;
    if (n === "__v_isReactive")
      return !i;
    if (n === "__v_isReadonly")
      return i;
    if (n === "__v_isShallow")
      return r;
    if (n === "__v_raw")
      return s === (i ? r ? xl : er : r ? Qi : Xi).get(t) || // receiver is not the reactive proxy, but has the same prototype
      // this means the receiver is a user proxy of the reactive proxy
      Object.getPrototypeOf(t) === Object.getPrototypeOf(s) ? t : void 0;
    const l = M(t);
    if (!i) {
      let u;
      if (l && (u = ul[n]))
        return u;
      if (n === "hasOwnProperty")
        return al;
    }
    const o = Reflect.get(
      t,
      n,
      // if this is a proxy wrapping a ref, return methods using the raw ref
      // as receiver so that we don't have to call `toRaw` on the ref in all
      // its class methods
      /* @__PURE__ */ le(t) ? t : s
    );
    if ((ze(n) ? Gi.has(n) : fl(n)) || (i || re(t, "get", n), r))
      return o;
    if (/* @__PURE__ */ le(o)) {
      const u = l && Ps(n) ? o : o.value;
      return i && K(u) ? /* @__PURE__ */ vs(u) : u;
    }
    return K(o) ? i ? /* @__PURE__ */ vs(o) : /* @__PURE__ */ Wn(o) : o;
  }
}
class Zi extends Yi {
  constructor(t = !1) {
    super(!1, t);
  }
  set(t, n, s, i) {
    let r = t[n];
    const l = M(t) && Ps(n);
    if (!this._isShallow) {
      const g = /* @__PURE__ */ Ye(r);
      if (!/* @__PURE__ */ Ce(s) && !/* @__PURE__ */ Ye(s) && (r = /* @__PURE__ */ H(r), s = /* @__PURE__ */ H(s)), !l && /* @__PURE__ */ le(r) && !/* @__PURE__ */ le(s))
        return g || (r.value = s), !0;
    }
    const o = l ? Number(n) < t.length : L(t, n), u = Reflect.set(
      t,
      n,
      s,
      /* @__PURE__ */ le(t) ? t : i
    );
    return t === /* @__PURE__ */ H(i) && u && (o ? Be(s, r) && tt(t, "set", n, s) : tt(t, "add", n, s)), u;
  }
  deleteProperty(t, n) {
    const s = L(t, n);
    t[n];
    const i = Reflect.deleteProperty(t, n);
    return i && s && tt(t, "delete", n, void 0), i;
  }
  has(t, n) {
    const s = Reflect.has(t, n);
    return (!ze(n) || !Gi.has(n)) && re(t, "has", n), s;
  }
  ownKeys(t) {
    return re(
      t,
      "iterate",
      M(t) ? "length" : St
    ), Reflect.ownKeys(t);
  }
}
class dl extends Yi {
  constructor(t = !1) {
    super(!0, t);
  }
  set(t, n) {
    return !0;
  }
  deleteProperty(t, n) {
    return !0;
  }
}
const pl = /* @__PURE__ */ new Zi(), hl = /* @__PURE__ */ new dl(), gl = /* @__PURE__ */ new Zi(!0);
const ys = (e) => e, gn = (e) => Reflect.getPrototypeOf(e);
function ml(e, t, n) {
  return function(...s) {
    const i = this.__v_raw, r = /* @__PURE__ */ H(i), l = ot(r), o = e === "entries" || e === Symbol.iterator && l, u = e === "keys" && l, g = i[e](...s), f = n ? ys : t ? ft : Te;
    return !t && re(
      r,
      "iterate",
      u ? ms : St
    ), oe(
      // inheriting all iterator properties
      Object.create(g),
      {
        // iterator protocol
        next() {
          const { value: y, done: C } = g.next();
          return C ? { value: y, done: C } : {
            value: o ? [f(y[0]), f(y[1])] : f(y),
            done: C
          };
        }
      }
    );
  };
}
function mn(e) {
  return function(...t) {
    return e === "delete" ? !1 : e === "clear" ? void 0 : this;
  };
}
function yl(e, t) {
  const n = {
    get(i) {
      const r = this.__v_raw, l = /* @__PURE__ */ H(r), o = /* @__PURE__ */ H(i);
      e || (Be(i, o) && re(l, "get", i), re(l, "get", o));
      const { has: u } = gn(l), g = t ? ys : e ? ft : Te;
      if (u.call(l, i))
        return g(r.get(i));
      if (u.call(l, o))
        return g(r.get(o));
      r !== l && r.get(i);
    },
    get size() {
      const i = this.__v_raw;
      return !e && re(/* @__PURE__ */ H(i), "iterate", St), i.size;
    },
    has(i) {
      const r = this.__v_raw, l = /* @__PURE__ */ H(r), o = /* @__PURE__ */ H(i);
      return e || (Be(i, o) && re(l, "has", i), re(l, "has", o)), i === o ? r.has(i) : r.has(i) || r.has(o);
    },
    forEach(i, r) {
      const l = this, o = l.__v_raw, u = /* @__PURE__ */ H(o), g = t ? ys : e ? ft : Te;
      return !e && re(u, "iterate", St), o.forEach((f, y) => i.call(r, g(f), g(y), l));
    }
  };
  return oe(
    n,
    e ? {
      add: mn("add"),
      set: mn("set"),
      delete: mn("delete"),
      clear: mn("clear")
    } : {
      add(i) {
        const r = /* @__PURE__ */ H(this), l = gn(r), o = /* @__PURE__ */ H(i), u = !t && !/* @__PURE__ */ Ce(i) && !/* @__PURE__ */ Ye(i) ? o : i;
        return l.has.call(r, u) || Be(i, u) && l.has.call(r, i) || Be(o, u) && l.has.call(r, o) || (r.add(u), tt(r, "add", u, u)), this;
      },
      set(i, r) {
        !t && !/* @__PURE__ */ Ce(r) && !/* @__PURE__ */ Ye(r) && (r = /* @__PURE__ */ H(r));
        const l = /* @__PURE__ */ H(this), { has: o, get: u } = gn(l);
        let g = o.call(l, i);
        g || (i = /* @__PURE__ */ H(i), g = o.call(l, i));
        const f = u.call(l, i);
        return l.set(i, r), g ? Be(r, f) && tt(l, "set", i, r) : tt(l, "add", i, r), this;
      },
      delete(i) {
        const r = /* @__PURE__ */ H(this), { has: l, get: o } = gn(r);
        let u = l.call(r, i);
        u || (i = /* @__PURE__ */ H(i), u = l.call(r, i)), o && o.call(r, i);
        const g = r.delete(i);
        return u && tt(r, "delete", i, void 0), g;
      },
      clear() {
        const i = /* @__PURE__ */ H(this), r = i.size !== 0, l = i.clear();
        return r && tt(
          i,
          "clear",
          void 0,
          void 0
        ), l;
      }
    }
  ), [
    "keys",
    "values",
    "entries",
    Symbol.iterator
  ].forEach((i) => {
    n[i] = ml(i, e, t);
  }), n;
}
function Fs(e, t) {
  const n = yl(e, t);
  return (s, i, r) => i === "__v_isReactive" ? !e : i === "__v_isReadonly" ? e : i === "__v_isShallow" ? t : i === "__v_raw" ? s : Reflect.get(
    L(n, i) && i in s ? n : s,
    i,
    r
  );
}
const vl = {
  get: /* @__PURE__ */ Fs(!1, !1)
}, _l = {
  get: /* @__PURE__ */ Fs(!1, !0)
}, bl = {
  get: /* @__PURE__ */ Fs(!0, !1)
};
const Xi = /* @__PURE__ */ new WeakMap(), Qi = /* @__PURE__ */ new WeakMap(), er = /* @__PURE__ */ new WeakMap(), xl = /* @__PURE__ */ new WeakMap();
function wl(e) {
  switch (e) {
    case "Object":
    case "Array":
      return 1;
    case "Map":
    case "Set":
    case "WeakMap":
    case "WeakSet":
      return 2;
    default:
      return 0;
  }
}
// @__NO_SIDE_EFFECTS__
function Wn(e) {
  return /* @__PURE__ */ Ye(e) ? e : Ds(
    e,
    !1,
    pl,
    vl,
    Xi
  );
}
// @__NO_SIDE_EFFECTS__
function Sl(e) {
  return Ds(
    e,
    !1,
    gl,
    _l,
    Qi
  );
}
// @__NO_SIDE_EFFECTS__
function vs(e) {
  return Ds(
    e,
    !0,
    hl,
    bl,
    er
  );
}
function Ds(e, t, n, s, i) {
  if (!K(e) || e.__v_raw && !(t && e.__v_isReactive) || e.__v_skip || !Object.isExtensible(e))
    return e;
  const r = i.get(e);
  if (r)
    return r;
  const l = wl(zr(e));
  if (l === 0)
    return e;
  const o = new Proxy(
    e,
    l === 2 ? s : n
  );
  return i.set(e, o), o;
}
// @__NO_SIDE_EFFECTS__
function ct(e) {
  return /* @__PURE__ */ Ye(e) ? /* @__PURE__ */ ct(e.__v_raw) : !!(e && e.__v_isReactive);
}
// @__NO_SIDE_EFFECTS__
function Ye(e) {
  return !!(e && e.__v_isReadonly);
}
// @__NO_SIDE_EFFECTS__
function Ce(e) {
  return !!(e && e.__v_isShallow);
}
// @__NO_SIDE_EFFECTS__
function Ns(e) {
  return e ? !!e.__v_raw : !1;
}
// @__NO_SIDE_EFFECTS__
function H(e) {
  const t = e && e.__v_raw;
  return t ? /* @__PURE__ */ H(t) : e;
}
function Cl(e) {
  return !L(e, "__v_skip") && Object.isExtensible(e) && Ni(e, "__v_skip", !0), e;
}
const Te = (e) => K(e) ? /* @__PURE__ */ Wn(e) : e, ft = (e) => K(e) ? /* @__PURE__ */ vs(e) : e;
// @__NO_SIDE_EFFECTS__
function le(e) {
  return e ? e.__v_isRef === !0 : !1;
}
// @__NO_SIDE_EFFECTS__
function ye(e) {
  return Tl(e, !1);
}
function Tl(e, t) {
  return /* @__PURE__ */ le(e) ? e : new Al(e, t);
}
class Al {
  constructor(t, n) {
    this.dep = new Rs(), this.__v_isRef = !0, this.__v_isShallow = !1, this._rawValue = n ? t : /* @__PURE__ */ H(t), this._value = n ? t : Te(t), this.__v_isShallow = n;
  }
  get value() {
    return this.dep.track(), this._value;
  }
  set value(t) {
    const n = this._rawValue, s = this.__v_isShallow || /* @__PURE__ */ Ce(t) || /* @__PURE__ */ Ye(t);
    t = s ? t : /* @__PURE__ */ H(t), Be(t, n) && (this._rawValue = t, this._value = s ? t : Te(t), this.dep.trigger());
  }
}
function Le(e) {
  return /* @__PURE__ */ le(e) ? e.value : e;
}
const El = {
  get: (e, t, n) => t === "__v_raw" ? e : Le(Reflect.get(e, t, n)),
  set: (e, t, n, s) => {
    const i = e[t];
    return /* @__PURE__ */ le(i) && !/* @__PURE__ */ le(n) ? (i.value = n, !0) : Reflect.set(e, t, n, s);
  }
};
function tr(e) {
  return /* @__PURE__ */ ct(e) ? e : new Proxy(e, El);
}
class Ol {
  constructor(t, n, s) {
    this.fn = t, this.setter = n, this._value = void 0, this.dep = new Rs(this), this.__v_isRef = !0, this.deps = void 0, this.depsTail = void 0, this.flags = 16, this.globalVersion = nn - 1, this.next = void 0, this.effect = this, this.__v_isReadonly = !n, this.isSSR = s;
  }
  /**
   * @internal
   */
  notify() {
    if (this.flags |= 16, !(this.flags & 8) && // avoid infinite self recursion
    G !== this)
      return Ui(this, !0), !0;
  }
  get value() {
    const t = this.dep.track();
    return Wi(this), t && (t.version = this.dep.version), this._value;
  }
  set value(t) {
    this.setter && this.setter(t);
  }
}
// @__NO_SIDE_EFFECTS__
function Pl(e, t, n = !1) {
  let s, i;
  return F(e) ? s = e : (s = e.get, i = e.set), new Ol(s, i, n);
}
const yn = {}, Tn = /* @__PURE__ */ new WeakMap();
let vt;
function Ml(e, t = !1, n = vt) {
  if (n) {
    let s = Tn.get(n);
    s || Tn.set(n, s = []), s.push(e);
  }
}
function Il(e, t, n = z) {
  const { immediate: s, deep: i, once: r, scheduler: l, augmentJob: o, call: u } = n, g = (E) => i ? E : /* @__PURE__ */ Ce(E) || i === !1 || i === 0 ? nt(E, 1) : nt(E);
  let f, y, C, T, D = !1, A = !1;
  if (/* @__PURE__ */ le(e) ? (y = () => e.value, D = /* @__PURE__ */ Ce(e)) : /* @__PURE__ */ ct(e) ? (y = () => g(e), D = !0) : M(e) ? (A = !0, D = e.some((E) => /* @__PURE__ */ ct(E) || /* @__PURE__ */ Ce(E)), y = () => e.map((E) => {
    if (/* @__PURE__ */ le(E))
      return E.value;
    if (/* @__PURE__ */ ct(E))
      return g(E);
    if (F(E))
      return u ? u(E, 2) : E();
  })) : F(e) ? t ? y = u ? () => u(e, 2) : e : y = () => {
    if (C) {
      Je();
      try {
        C();
      } finally {
        Ge();
      }
    }
    const E = vt;
    vt = f;
    try {
      return u ? u(e, 3, [T]) : e(T);
    } finally {
      vt = E;
    }
  } : y = qe, t && i) {
    const E = y, X = i === !0 ? 1 / 0 : i;
    y = () => nt(E(), X);
  }
  const J = ll(), W = () => {
    f.stop(), J && J.active && Os(J.effects, f);
  };
  if (r && t) {
    const E = t;
    t = (...X) => {
      try {
        return E(...X);
      } finally {
        W();
      }
    };
  }
  let j = A ? new Array(e.length).fill(yn) : yn;
  const V = (E) => {
    if (!(!(f.flags & 1) || !f.dirty && !E))
      if (t) {
        const X = f.run();
        if (E || i || D || (A ? X.some((be, he) => Be(be, j[he])) : Be(X, j))) {
          const be = vt;
          Je();
          try {
            C && C(), vt = f;
            const he = [
              X,
              // pass undefined as the old value when it's changed for the first time
              j === yn ? void 0 : A && j[0] === yn ? [] : j,
              T
            ];
            j = X, u ? u(t, 3, he) : (
              // @ts-expect-error
              t(...he)
            );
          } finally {
            vt = be, Ge();
          }
        }
      } else
        f.run();
  };
  return o && o(V), f = new Li(y), f.scheduler = l ? () => l(V, !1) : V, T = (E) => Ml(E, !1, f), C = f.onStop = () => {
    const E = Tn.get(f);
    if (E) {
      if (u)
        u(E, 4);
      else
        for (const X of E) X();
      Tn.delete(f);
    }
  }, t ? s ? V(!0) : j = f.run() : l ? l(V.bind(null, !0), !0) : f.run(), W.pause = f.pause.bind(f), W.resume = f.resume.bind(f), W.stop = W, W;
}
function nt(e, t = 1 / 0, n) {
  if (t <= 0 || !K(e) || e.__v_skip || (n = n || /* @__PURE__ */ new Map(), (n.get(e) || 0) >= t))
    return e;
  if (n.set(e, t), t--, /* @__PURE__ */ le(e))
    nt(e.value, t, n);
  else if (M(e))
    for (let s = 0; s < e.length; s++)
      nt(e[s], t, n);
  else if (Tt(e) || ot(e))
    e.forEach((s) => {
      nt(s, t, n);
    });
  else if (Fi(e)) {
    for (const s in e)
      nt(e[s], t, n);
    for (const s of Object.getOwnPropertySymbols(e))
      Object.prototype.propertyIsEnumerable.call(e, s) && nt(e[s], t, n);
  }
  return e;
}
function dn(e, t, n, s) {
  try {
    return s ? e(...s) : e();
  } catch (i) {
    qn(i, t, n);
  }
}
function Ie(e, t, n, s) {
  if (F(e)) {
    const i = dn(e, t, n, s);
    return i && ki(i) && i.catch((r) => {
      qn(r, t, n);
    }), i;
  }
  if (M(e)) {
    const i = [];
    for (let r = 0; r < e.length; r++)
      i.push(Ie(e[r], t, n, s));
    return i;
  }
}
function qn(e, t, n, s = !0) {
  const i = t ? t.vnode : null, { errorHandler: r, throwUnhandledErrorInProduction: l } = t && t.appContext.config || z;
  if (t) {
    let o = t.parent;
    const u = t.proxy, g = `https://vuejs.org/error-reference/#runtime-${n}`;
    for (; o; ) {
      const f = o.ec;
      if (f) {
        for (let y = 0; y < f.length; y++)
          if (f[y](e, u, g) === !1)
            return;
      }
      o = o.parent;
    }
    if (r) {
      Je(), dn(r, null, 10, [
        e,
        u,
        g
      ]), Ge();
      return;
    }
  }
  kl(e, n, i, s, l);
}
function kl(e, t, n, s = !0, i = !1) {
  if (i)
    throw e;
  console.error(e);
}
const fe = [];
let Oe = -1;
const Ue = [];
let lt = null, Mt = 0;
const nr = /* @__PURE__ */ Promise.resolve();
let An = null;
function sr(e) {
  const t = An || nr;
  return e ? t.then(this ? e.bind(this) : e) : t;
}
function Rl(e) {
  let t = Oe + 1, n = fe.length;
  for (; t < n; ) {
    const s = t + n >>> 1, i = fe[s], r = rn(i);
    r < e || r === e && i.flags & 2 ? t = s + 1 : n = s;
  }
  return t;
}
function js(e) {
  if (!(e.flags & 1)) {
    const t = rn(e), n = fe[fe.length - 1];
    !n || // fast path when the job id is larger than the tail
    !(e.flags & 2) && t >= rn(n) ? fe.push(e) : fe.splice(Rl(t), 0, e), e.flags |= 1, ir();
  }
}
function ir() {
  An || (An = nr.then(or));
}
function Fl(e) {
  if (!M(e))
    lt && e.id === -1 ? lt.splice(Mt + 1, 0, e) : e.flags & 1 || (Ue.push(e), e.flags |= 1);
  else
    for (let t = 0; t < e.length; t++)
      Ue.push(e[t]);
  ir();
}
function rr(e, t, n, s = Oe + 1) {
  for (; s < fe.length; s++) {
    const i = fe[s];
    if (i && i.flags & 2) {
      if (e && i.id !== e.uid || t !== void 0 && !(i.id >= t))
        continue;
      fe.splice(s, 1), s = e ? s - 1 : Oe, i.flags & 4 && (i.flags &= -2), i(), i.flags & 4 || (i.flags &= -2);
    }
  }
}
function lr(e, t, n = 0) {
  if (Ue.length) {
    let s = Ue, i = 0;
    if (t) {
      s = [];
      for (let l = 0; l < Ue.length; l++) {
        const o = Ue[l];
        (o.i !== void 0 ? !o.i || o.i.uid < n : t.has(o)) ? Ue[i++] = o : s.push(o);
      }
    }
    const r = [...new Set(s)].sort((l, o) => rn(l) - rn(o));
    if (Ue.length = i, lt) {
      for (let l = 0; l < r.length; l++)
        lt.push(r[l]);
      return;
    }
    for (lt = r, Mt = 0; Mt < lt.length; Mt++) {
      const l = lt[Mt];
      l.flags & 4 && (l.flags &= -2), l.flags & 8 || l(), l.flags &= -2;
    }
    lt = null, Mt = 0;
  }
}
let is = !1;
function Dl(e, t) {
  if (is) {
    e();
    return;
  }
  const n = t === void 0 ? void 0 : new Set(Ue);
  e(), is = !0;
  try {
    rr(void 0, t), lr(void 0, n, t);
  } finally {
    is = !1;
  }
}
const rn = (e) => e.id == null ? e.flags & 2 ? -1 : 1 / 0 : e.id;
function or(e) {
  try {
    for (Oe = 0; Oe < fe.length; Oe++) {
      const t = fe[Oe];
      t && !(t.flags & 8) && (t.flags & 4 && (t.flags &= -2), dn(
        t,
        t.i,
        t.i ? 15 : 14
      ), t.flags & 4 || (t.flags &= -2));
    }
  } finally {
    for (; Oe < fe.length; Oe++) {
      const t = fe[Oe];
      t && (t.flags &= -2);
    }
    Oe = -1, fe.length = 0, lr(), An = null, (fe.length || Ue.length) && or();
  }
}
let Se = null, cr = null;
function En(e) {
  const t = Se;
  return Se = e, cr = e && e.type.__scopeId || null, t;
}
function Nl(e, t = Se, n) {
  if (!t || e._n)
    return e;
  const s = (...i) => {
    s._d && In(-1);
    const r = En(t), l = Ct.length;
    let o;
    try {
      o = e(...i);
    } finally {
      for (let u = Ct.length; u > l; u--) kr();
      En(r), s._d && In(1);
    }
    return o;
  };
  return s._n = !0, s._c = !0, s._d = !0, s;
}
function gt(e, t) {
  if (Se === null)
    return e;
  const n = Zn(Se), s = e.dirs || (e.dirs = []);
  for (let i = 0; i < t.length; i++) {
    let [r, l, o, u = z] = t[i];
    r && (F(r) && (r = {
      mounted: r,
      updated: r
    }), r.deep && nt(l), s.push({
      dir: r,
      instance: n,
      value: l,
      oldValue: void 0,
      arg: o,
      modifiers: u
    }));
  }
  return e;
}
function mt(e, t, n, s) {
  const i = e.dirs, r = t && t.dirs;
  for (let l = 0; l < i.length; l++) {
    const o = i[l];
    r && (o.oldValue = r[l].value);
    let u = o.dir[s];
    u && (Je(), Ie(u, n, 8, [
      e.el,
      o,
      e,
      t
    ]), Ge());
  }
}
function jl(e, t) {
  if (ae) {
    let n = ae.provides;
    const s = ae.parent && ae.parent.provides;
    s === n && (n = ae.provides = Object.create(s)), n[e] = t;
  }
}
function xn(e, t, n = !1) {
  const s = No();
  if (s || Rt) {
    let i = Rt ? Rt._context.provides : s ? s.parent == null || s.ce ? s.vnode.appContext && s.vnode.appContext.provides : s.parent.provides : void 0;
    if (i && e in i)
      return i[e];
    if (arguments.length > 1)
      return n && F(t) ? t.call(s && s.proxy) : t;
  }
}
const $l = /* @__PURE__ */ Symbol.for("v-scx"), Vl = () => xn($l);
function xt(e, t, n) {
  return ur(e, t, n);
}
function ur(e, t, n = z) {
  const { immediate: s, deep: i, flush: r, once: l } = n, o = oe({}, n), u = t && s || !t && r !== "post";
  let g;
  if (un) {
    if (r === "sync") {
      const T = Vl();
      g = T.__watcherHandles || (T.__watcherHandles = []);
    } else if (!u) {
      const T = () => {
      };
      return T.stop = qe, T.resume = qe, T.pause = qe, T;
    }
  }
  const f = ae;
  o.call = (T, D, A) => Ie(T, f, D, A);
  let y = !1;
  r === "post" ? o.scheduler = (T) => {
    T.i = f, pe(T, f && f.suspense);
  } : r !== "sync" && (y = !0, o.scheduler = (T, D) => {
    D ? T() : js(T);
  }), o.augmentJob = (T) => {
    t && (T.flags |= 4), y && (T.flags |= 2, f && (T.id = f.uid, T.i = f));
  };
  const C = Il(e, t, o);
  return un && (g ? g.push(C) : u && C()), C;
}
function Ll(e, t, n) {
  const s = this.proxy, i = Q(e) ? e.includes(".") ? fr(s, e) : () => s[e] : e.bind(s, s);
  let r;
  F(t) ? r = t : (r = t.handler, n = t);
  const l = pn(this), o = ur(i, r.bind(s), n);
  return l(), o;
}
function fr(e, t) {
  const n = t.split(".");
  return () => {
    let s = e;
    for (let i = 0; i < n.length && s; i++)
      s = s[n[i]];
    return s;
  };
}
const Hl = /* @__PURE__ */ Symbol("_vte"), zn = (e) => e.__isTeleport, rs = /* @__PURE__ */ Symbol("_leaveCb");
function Ul(e) {
  let t = e[0];
  if (e.length > 1) {
    for (const n of e)
      if (n.type !== ke) {
        t = n;
        break;
      }
  }
  return t;
}
function ar(e) {
  if (!$s(e))
    return zn(e.type) && e.children ? Ul(e.children) : e;
  if (e.component)
    return e.component.subTree;
  const { shapeFlag: t, children: n } = e;
  if (n) {
    if (t & 16)
      return n[0];
    if (t & 32 && F(n.default))
      return n.default();
  }
}
function On(e, t) {
  if (e.shapeFlag & 6 && e.component) {
    e.transition = t;
    const n = e.component.subTree;
    On(
      zn(n.type) && ar(n) || n,
      t
    );
  } else if (e.shapeFlag & 128)
    e.ssContent.transition = t.clone(e.ssContent), e.ssFallback.transition = t.clone(e.ssFallback);
  else if (e.transition = t, e.type === Y && M(e.children)) {
    const n = _r(e.children, !1);
    n && On(n, t);
  }
}
function _s(e) {
  if (e.component)
    return _s(e.component.subTree);
  if (e.type === Y) {
    const t = M(e.children) && _r(e.children, !1);
    return t ? _s(t) : void 0;
  }
  if (e.type !== ke)
    return e;
}
function dr(e) {
  e.ids = [e.ids[0] + e.ids[2]++ + "-", 0, 0];
}
function ni(e, t) {
  let n;
  return !!((n = Object.getOwnPropertyDescriptor(e, t)) && !n.configurable);
}
const Pn = /* @__PURE__ */ new WeakMap();
function Yt(e, t, n, s, i = !1) {
  if (M(e)) {
    e.forEach(
      (A, J) => Yt(
        A,
        t && (M(t) ? t[J] : t),
        n,
        s,
        i
      )
    );
    return;
  }
  if (Zt(s) && !i) {
    s.shapeFlag & 512 && s.type.__asyncResolved && s.component.subTree.component && Yt(e, t, n, s.component.subTree);
    return;
  }
  const r = s.shapeFlag & 4 ? Zn(s.component) : s.el, l = i ? null : r, { i: o, r: u } = e, g = t && t.r, f = o.refs === z ? o.refs = {} : o.refs, y = o.setupState, C = /* @__PURE__ */ H(y), T = y === z ? Ii : (A) => ni(f, A) ? !1 : L(C, A), D = (A, J) => !(J && ni(f, J));
  if (g != null && g !== u) {
    if (si(t), Q(g))
      f[g] = null, T(g) && (y[g] = null);
    else if (/* @__PURE__ */ le(g)) {
      const A = t;
      D(g, A.k) && (g.value = null), A.k && (f[A.k] = null);
    }
  }
  if (F(u))
    dn(u, o, 12, [l, f]);
  else {
    const A = Q(u), J = /* @__PURE__ */ le(u);
    if (A || J) {
      const W = () => {
        if (e.f) {
          const j = A ? T(u) ? y[u] : f[u] : D() || !e.k ? u.value : f[e.k];
          if (i)
            M(j) && Os(j, r);
          else if (M(j))
            j.includes(r) || j.push(r);
          else if (A)
            f[u] = [r], T(u) && (y[u] = f[u]);
          else {
            const V = [r];
            D(u, e.k) && (u.value = V), e.k && (f[e.k] = V);
          }
        } else A ? (f[u] = l, T(u) && (y[u] = l)) : J && (D(u, e.k) && (u.value = l), e.k && (f[e.k] = l));
      };
      if (l) {
        const j = () => {
          W(), Pn.delete(e);
        };
        j.id = -1, Pn.set(e, j), pe(j, n);
      } else
        si(e), W();
    }
  }
}
function si(e) {
  const t = Pn.get(e);
  t && (t.flags |= 8, Pn.delete(e));
}
Un().requestIdleCallback;
Un().cancelIdleCallback;
const Zt = (e) => !!e.type.__asyncLoader, $s = (e) => e.type.__isKeepAlive;
function Kl(e, t) {
  pr(e, "a", t);
}
function Bl(e, t) {
  pr(e, "da", t);
}
function pr(e, t, n = ae) {
  const s = e.__wdc || (e.__wdc = () => {
    let i = n;
    for (; i; ) {
      if (i.isDeactivated)
        return;
      i = i.parent;
    }
    return e();
  });
  if (Jn(t, s, n), n) {
    let i = n.parent;
    for (; i && i.parent; )
      $s(i.parent.vnode) && Wl(s, t, n, i), i = i.parent;
  }
}
function Wl(e, t, n, s) {
  const i = Jn(
    t,
    e,
    s,
    !0
    /* prepend */
  );
  hr(() => {
    Os(s[t], i);
  }, n);
}
function Jn(e, t, n = ae, s = !1) {
  if (n) {
    const i = n[e] || (n[e] = []), r = t.__weh || (t.__weh = (...l) => {
      Je();
      const o = pn(n), u = Ie(t, n, e, l);
      return o(), Ge(), u;
    });
    return s ? i.unshift(r) : i.push(r), r;
  }
}
const st = (e) => (t, n = ae) => {
  (!un || e === "sp") && Jn(e, (...s) => t(...s), n);
}, ql = st("bm"), zl = st("m"), Jl = st(
  "bu"
), Gl = st("u"), Yl = st(
  "bum"
), hr = st("um"), Zl = st(
  "sp"
), Xl = st("rtg"), Ql = st("rtc");
function eo(e, t = ae) {
  Jn("ec", e, t);
}
const to = /* @__PURE__ */ Symbol.for("v-ndc");
function ce(e, t, n, s) {
  let i;
  const r = n, l = M(e);
  if (l || Q(e)) {
    const o = l && /* @__PURE__ */ ct(e);
    let u = !1, g = !1;
    o && (u = !/* @__PURE__ */ Ce(e), g = /* @__PURE__ */ Ye(e), e = Bn(e)), i = new Array(e.length);
    for (let f = 0, y = e.length; f < y; f++)
      i[f] = t(
        u ? g ? ft(Te(e[f])) : Te(e[f]) : e[f],
        f,
        void 0,
        r
      );
  } else if (typeof e == "number")
    if (!Number.isInteger(e) || e < 0)
      i = [];
    else {
      i = new Array(e);
      for (let o = 0; o < e; o++)
        i[o] = t(o + 1, o, void 0, r);
    }
  else if (K(e))
    if (e[Symbol.iterator])
      i = Array.from(
        e,
        (o, u) => t(o, u, void 0, r)
      );
    else {
      const o = Object.keys(e);
      i = new Array(o.length);
      for (let u = 0, g = o.length; u < g; u++) {
        const f = o[u];
        i[u] = t(e[f], f, u, r);
      }
    }
  else
    i = [];
  return i;
}
const bs = (e) => e ? Nr(e) ? Zn(e) : bs(e.parent) : null, Xt = (
  // Move PURE marker to new line to workaround compiler discarding it
  // due to type annotation
  /* @__PURE__ */ oe(/* @__PURE__ */ Object.create(null), {
    $: (e) => e,
    $el: (e) => e.vnode.el,
    $data: (e) => e.data,
    $props: (e) => e.props,
    $attrs: (e) => e.attrs,
    $slots: (e) => e.slots,
    $refs: (e) => e.refs,
    $parent: (e) => bs(e.parent),
    $root: (e) => bs(e.root),
    $host: (e) => e.ce,
    $emit: (e) => e.emit,
    $options: (e) => mr(e),
    $forceUpdate: (e) => e.f || (e.f = () => {
      js(e.update);
    }),
    $nextTick: (e) => e.n || (e.n = sr.bind(e.proxy)),
    $watch: (e) => Ll.bind(e)
  })
), ls = (e, t) => e !== z && !e.__isScriptSetup && L(e, t), no = {
  get({ _: e }, t) {
    if (t === "__v_skip")
      return !0;
    const { ctx: n, setupState: s, data: i, props: r, accessCache: l, type: o, appContext: u } = e;
    if (t[0] !== "$") {
      const C = l[t];
      if (C !== void 0)
        switch (C) {
          case 1:
            return s[t];
          case 2:
            return i[t];
          case 4:
            return n[t];
          case 3:
            return r[t];
        }
      else {
        if (ls(s, t))
          return l[t] = 1, s[t];
        if (i !== z && L(i, t))
          return l[t] = 2, i[t];
        if (L(r, t))
          return l[t] = 3, r[t];
        if (n !== z && L(n, t))
          return l[t] = 4, n[t];
        xs && (l[t] = 0);
      }
    }
    const g = Xt[t];
    let f, y;
    if (g)
      return t === "$attrs" && re(e.attrs, "get", ""), g(e);
    if (
      // css module (injected by vue-loader)
      (f = o.__cssModules) && (f = f[t])
    )
      return f;
    if (n !== z && L(n, t))
      return l[t] = 4, n[t];
    if (
      // global properties
      y = u.config.globalProperties, L(y, t)
    )
      return y[t];
  },
  set({ _: e }, t, n) {
    const { data: s, setupState: i, ctx: r } = e;
    return ls(i, t) ? (i[t] = n, !0) : s !== z && L(s, t) ? (s[t] = n, !0) : L(e.props, t) || t[0] === "$" && t.slice(1) in e ? !1 : (r[t] = n, !0);
  },
  has({
    _: { data: e, setupState: t, accessCache: n, ctx: s, appContext: i, props: r, type: l }
  }, o) {
    let u;
    return !!(n[o] || e !== z && o[0] !== "$" && L(e, o) || ls(t, o) || L(r, o) || L(s, o) || L(Xt, o) || L(i.config.globalProperties, o) || (u = l.__cssModules) && u[o]);
  },
  defineProperty(e, t, n) {
    return n.get != null ? e._.accessCache[t] = 0 : L(n, "value") && this.set(e, t, n.value, null), Reflect.defineProperty(e, t, n);
  }
};
function ii(e) {
  return M(e) ? e.reduce(
    (t, n) => (t[n] = null, t),
    {}
  ) : e;
}
let xs = !0;
function so(e) {
  const t = mr(e), n = e.proxy, s = e.ctx;
  xs = !1, t.beforeCreate && ri(t.beforeCreate, e, "bc");
  const {
    // state
    data: i,
    computed: r,
    methods: l,
    watch: o,
    provide: u,
    inject: g,
    // lifecycle
    created: f,
    beforeMount: y,
    mounted: C,
    beforeUpdate: T,
    updated: D,
    activated: A,
    deactivated: J,
    beforeDestroy: W,
    beforeUnmount: j,
    destroyed: V,
    unmounted: E,
    render: X,
    renderTracked: be,
    renderTriggered: he,
    errorCaptured: Ae,
    serverPrefetch: it,
    // public API
    expose: Re,
    inheritAttrs: at,
    // assets
    components: dt,
    directives: rt,
    filters: Et
  } = t;
  if (g && io(g, s, null), l)
    for (const Z in l) {
      const U = l[Z];
      F(U) && (s[Z] = U.bind(n));
    }
  if (i) {
    const Z = i.call(n, n);
    K(Z) && (e.data = /* @__PURE__ */ Wn(Z));
  }
  if (xs = !0, r)
    for (const Z in r) {
      const U = r[Z], Ze = F(U) ? U.bind(n, n) : F(U.get) ? U.get.bind(n, n) : qe, Ee = !F(U) && F(U.set) ? U.set.bind(n) : qe, xe = ee({
        get: Ze,
        set: Ee
      });
      Object.defineProperty(s, Z, {
        enumerable: !0,
        configurable: !0,
        get: () => xe.value,
        set: (de) => xe.value = de
      });
    }
  if (o)
    for (const Z in o)
      gr(o[Z], s, n, Z);
  if (u) {
    const Z = F(u) ? u.call(n) : u;
    Reflect.ownKeys(Z).forEach((U) => {
      jl(U, Z[U]);
    });
  }
  f && ri(f, e, "c");
  function ne(Z, U) {
    M(U) ? U.forEach((Ze) => Z(Ze.bind(n))) : U && Z(U.bind(n));
  }
  if (ne(ql, y), ne(zl, C), ne(Jl, T), ne(Gl, D), ne(Kl, A), ne(Bl, J), ne(eo, Ae), ne(Ql, be), ne(Xl, he), ne(Yl, j), ne(hr, E), ne(Zl, it), M(Re))
    if (Re.length) {
      const Z = e.exposed || (e.exposed = {});
      Re.forEach((U) => {
        Object.defineProperty(Z, U, {
          get: () => n[U],
          set: (Ze) => n[U] = Ze,
          enumerable: !0
        });
      });
    } else e.exposed || (e.exposed = {});
  X && e.render === qe && (e.render = X), at != null && (e.inheritAttrs = at), dt && (e.components = dt), rt && (e.directives = rt), it && dr(e);
}
function io(e, t, n = qe) {
  M(e) && (e = ws(e));
  for (const s in e) {
    const i = e[s];
    let r;
    K(i) ? "default" in i ? r = xn(
      i.from || s,
      i.default,
      !0
    ) : r = xn(i.from || s) : r = xn(i), /* @__PURE__ */ le(r) ? Object.defineProperty(t, s, {
      enumerable: !0,
      configurable: !0,
      get: () => r.value,
      set: (l) => r.value = l
    }) : t[s] = r;
  }
}
function ri(e, t, n) {
  Ie(
    M(e) ? e.map((s) => s.bind(t.proxy)) : e.bind(t.proxy),
    t,
    n
  );
}
function gr(e, t, n, s) {
  let i = s.includes(".") ? fr(n, s) : () => n[s];
  if (Q(e)) {
    const r = t[e];
    F(r) && xt(i, r);
  } else if (F(e))
    xt(i, e.bind(n));
  else if (K(e))
    if (M(e))
      e.forEach((r) => gr(r, t, n, s));
    else {
      const r = F(e.handler) ? e.handler.bind(n) : t[e.handler];
      F(r) && xt(i, r, e);
    }
}
function mr(e) {
  const t = e.type, { mixins: n, extends: s } = t, {
    mixins: i,
    optionsCache: r,
    config: { optionMergeStrategies: l }
  } = e.appContext, o = r.get(t);
  let u;
  return o ? u = o : !i.length && !n && !s ? u = t : (u = {}, i.length && i.forEach(
    (g) => Mn(u, g, l, !0)
  ), Mn(u, t, l)), K(t) && r.set(t, u), u;
}
function Mn(e, t, n, s = !1) {
  const { mixins: i, extends: r } = t;
  r && Mn(e, r, n, !0), i && i.forEach(
    (l) => Mn(e, l, n, !0)
  );
  for (const l in t)
    if (!(s && l === "expose")) {
      const o = ro[l] || n && n[l];
      e[l] = o ? o(e[l], t[l]) : t[l];
    }
  return e;
}
const ro = {
  data: li,
  props: oi,
  emits: oi,
  // objects
  methods: Bt,
  computed: Bt,
  // lifecycle
  beforeCreate: ue,
  created: ue,
  beforeMount: ue,
  mounted: ue,
  beforeUpdate: ue,
  updated: ue,
  beforeDestroy: ue,
  beforeUnmount: ue,
  destroyed: ue,
  unmounted: ue,
  activated: ue,
  deactivated: ue,
  errorCaptured: ue,
  serverPrefetch: ue,
  // assets
  components: Bt,
  directives: Bt,
  // watch
  watch: oo,
  // provide / inject
  provide: li,
  inject: lo
};
function li(e, t) {
  return t ? e ? function() {
    return oe(
      F(e) ? e.call(this, this) : e,
      F(t) ? t.call(this, this) : t
    );
  } : t : e;
}
function lo(e, t) {
  return Bt(ws(e), ws(t));
}
function ws(e) {
  if (M(e)) {
    const t = {};
    for (let n = 0; n < e.length; n++)
      t[e[n]] = e[n];
    return t;
  }
  return e;
}
function ue(e, t) {
  return e ? [...new Set([].concat(e, t))] : t;
}
function Bt(e, t) {
  return e ? oe(/* @__PURE__ */ Object.create(null), e, t) : t;
}
function oi(e, t) {
  return e ? M(e) && M(t) ? [.../* @__PURE__ */ new Set([...e, ...t])] : oe(
    /* @__PURE__ */ Object.create(null),
    ii(e),
    ii(t ?? {})
  ) : t;
}
function oo(e, t) {
  if (!e) return t;
  if (!t) return e;
  const n = oe(/* @__PURE__ */ Object.create(null), e);
  for (const s in t)
    n[s] = ue(e[s], t[s]);
  return n;
}
function yr() {
  return {
    app: null,
    config: {
      isNativeTag: Ii,
      performance: !1,
      globalProperties: {},
      optionMergeStrategies: {},
      errorHandler: void 0,
      warnHandler: void 0,
      compilerOptions: {}
    },
    mixins: [],
    components: {},
    directives: {},
    provides: /* @__PURE__ */ Object.create(null),
    optionsCache: /* @__PURE__ */ new WeakMap(),
    propsCache: /* @__PURE__ */ new WeakMap(),
    emitsCache: /* @__PURE__ */ new WeakMap()
  };
}
let co = 0;
function uo(e, t) {
  return function(s, i = null) {
    F(s) || (s = oe({}, s)), i != null && !K(i) && (i = null);
    const r = yr(), l = /* @__PURE__ */ new WeakSet(), o = [];
    let u = !1;
    const g = r.app = {
      _uid: co++,
      _component: s,
      _props: i,
      _container: null,
      _context: r,
      _instance: null,
      version: Uo,
      get config() {
        return r.config;
      },
      set config(f) {
      },
      use(f, ...y) {
        return l.has(f) || (f && F(f.install) ? (l.add(f), f.install(g, ...y)) : F(f) && (l.add(f), f(g, ...y))), g;
      },
      mixin(f) {
        return r.mixins.includes(f) || r.mixins.push(f), g;
      },
      component(f, y) {
        return y ? (r.components[f] = y, g) : r.components[f];
      },
      directive(f, y) {
        return y ? (r.directives[f] = y, g) : r.directives[f];
      },
      mount(f, y, C) {
        if (!u) {
          const T = g._ceVNode || _e(s, i);
          return T.appContext = r, C === !0 ? C = "svg" : C === !1 && (C = void 0), e(T, f, C), u = !0, g._container = f, f.__vue_app__ = g, Zn(T.component);
        }
      },
      onUnmount(f) {
        o.push(f);
      },
      unmount() {
        u && (Ie(
          o,
          g._instance,
          16
        ), e(null, g._container), delete g._container.__vue_app__);
      },
      provide(f, y) {
        return r.provides[f] = y, g;
      },
      runWithContext(f) {
        const y = Rt;
        Rt = g;
        try {
          return f();
        } finally {
          Rt = y;
        }
      }
    };
    return g;
  };
}
let Rt = null;
const fo = (e, t) => t === "modelValue" || t === "model-value" ? e.modelModifiers : e[`${t}Modifiers`] || e[`${Pe(t)}Modifiers`] || e[`${At(t)}Modifiers`];
function ao(e, t, ...n) {
  if (e.isUnmounted) return;
  const s = e.vnode.props || z;
  let i = n;
  const r = t.startsWith("update:"), l = r && fo(s, t.slice(7));
  l && (l.trim && (i = n.map((f) => Q(f) ? f.trim() : f)), l.number && (i = i.map(Hn)));
  let o, u = s[o = Qn(t)] || // also try camelCase event handler (#2249)
  s[o = Qn(Pe(t))];
  !u && r && (u = s[o = Qn(At(t))]), u && Ie(
    u,
    e,
    6,
    i
  );
  const g = s[o + "Once"];
  if (g) {
    if (!e.emitted)
      e.emitted = {};
    else if (e.emitted[o])
      return;
    e.emitted[o] = !0, Ie(
      g,
      e,
      6,
      i
    );
  }
}
const po = /* @__PURE__ */ new WeakMap();
function vr(e, t, n = !1) {
  const s = n ? po : t.emitsCache, i = s.get(e);
  if (i !== void 0)
    return i;
  const r = e.emits;
  let l = {}, o = !1;
  if (!F(e)) {
    const u = (g) => {
      const f = vr(g, t, !0);
      f && (o = !0, oe(l, f));
    };
    !n && t.mixins.length && t.mixins.forEach(u), e.extends && u(e.extends), e.mixins && e.mixins.forEach(u);
  }
  return !r && !o ? (K(e) && s.set(e, null), null) : (M(r) ? r.forEach((u) => l[u] = null) : oe(l, r), K(e) && s.set(e, l), l);
}
function Gn(e, t) {
  return !e || !$n(t) ? !1 : (t = t.slice(2), t = t === "Once" ? t : t.replace(/Once$/, ""), L(e, t[0].toLowerCase() + t.slice(1)) || L(e, At(t)) || L(e, t));
}
function ci(e) {
  const {
    type: t,
    vnode: n,
    proxy: s,
    withProxy: i,
    propsOptions: [r],
    slots: l,
    attrs: o,
    emit: u,
    render: g,
    renderCache: f,
    props: y,
    data: C,
    setupState: T,
    ctx: D,
    inheritAttrs: A
  } = e, J = En(e);
  let W, j;
  try {
    if (n.shapeFlag & 4) {
      const E = i || s, X = E;
      W = Ke(
        g.call(
          X,
          E,
          f,
          y,
          T,
          C,
          D
        )
      ), j = o;
    } else {
      const E = t;
      W = Ke(
        E.length > 1 ? E(
          y,
          { attrs: o, slots: l, emit: u }
        ) : E(
          y,
          null
        )
      ), j = t.props ? o : ho(o);
    }
  } catch (E) {
    Ct.length = 0, qn(E, e, 1), W = _e(ke);
  }
  let V = W;
  if (j && A !== !1) {
    const E = Object.keys(j), { shapeFlag: X } = V;
    E.length && X & 7 && (r && E.some(Vn) && (j = go(
      j,
      r
    )), V = Nt(V, j, !1, !0));
  }
  if (n.dirs && (V = Nt(V, null, !1, !0), V.dirs = V.dirs ? V.dirs.concat(n.dirs) : n.dirs), n.transition) {
    const E = zn(V.type) && ar(V) || V;
    On(E, n.transition);
  }
  return W = V, En(J), W;
}
function _r(e, t = !0) {
  let n;
  for (let s = 0; s < e.length; s++) {
    const i = e[s];
    if (on(i)) {
      if (i.type !== ke || i.children === "v-if") {
        if (n)
          return;
        n = i;
      }
    } else
      return;
  }
  return n;
}
const ho = (e) => {
  let t;
  for (const n in e)
    (n === "class" || n === "style" || $n(n)) && ((t || (t = {}))[n] = e[n]);
  return t;
}, go = (e, t) => {
  const n = {};
  for (const s in e)
    (!Vn(s) || !(s.slice(9) in t)) && (n[s] = e[s]);
  return n;
};
function mo(e, t, n) {
  const { props: s, children: i, component: r } = e, { props: l, children: o, patchFlag: u } = t, g = r.emitsOptions;
  if (t.dirs || t.transition)
    return !0;
  if (n && u >= 0) {
    if (u & 1024)
      return !0;
    if (u & 16)
      return s ? ui(s, l, g) : !!l;
    if (u & 8) {
      const f = t.dynamicProps;
      for (let y = 0; y < f.length; y++) {
        const C = f[y];
        if (br(l, s, C) && !Gn(g, C))
          return !0;
      }
    }
  } else
    return (i || o) && (!o || !o.$stable) ? !0 : s === l ? !1 : s ? l ? ui(s, l, g) : !0 : !!l;
  return !1;
}
function ui(e, t, n) {
  const s = Object.keys(t);
  if (s.length !== Object.keys(e).length)
    return !0;
  for (let i = 0; i < s.length; i++) {
    const r = s[i];
    if (!L(e, r) || br(t, e, r) && !Gn(n, r))
      return !0;
  }
  return !1;
}
function br(e, t, n) {
  const s = e[n], i = t[n];
  return n === "style" && K(s) && K(i) ? !ut(s, i) : s !== i;
}
function yo({ vnode: e, parent: t, suspense: n }, s) {
  for (; t; ) {
    const i = t.subTree;
    if (i.suspense && i.suspense.activeBranch === e && (i.suspense.vnode.el = i.el = s, e = i), i === e)
      (e = t.vnode).el = s, t = t.parent;
    else
      break;
  }
  n && n.activeBranch === e && (n.vnode.el = s);
}
const xr = {}, wr = () => Object.create(xr), Sr = (e) => Object.getPrototypeOf(e) === xr;
function vo(e, t, n, s = !1) {
  const i = {}, r = wr();
  e.propsDefaults = /* @__PURE__ */ Object.create(null), Cr(e, t, i, r);
  for (const l in e.propsOptions[0])
    l in i || (i[l] = void 0);
  n ? e.props = s ? i : /* @__PURE__ */ Sl(i) : e.type.props ? e.props = i : e.props = r, e.attrs = r;
}
function _o(e, t, n, s) {
  const {
    props: i,
    attrs: r,
    vnode: { patchFlag: l }
  } = e, o = /* @__PURE__ */ H(i), [u] = e.propsOptions;
  let g = !1;
  if (
    // always force full diff in dev
    // - #1942 if hmr is enabled with sfc component
    // - vite#872 non-sfc component used by sfc component
    (s || l > 0) && !(l & 16)
  ) {
    if (l & 8) {
      const f = e.vnode.dynamicProps;
      for (let y = 0; y < f.length; y++) {
        let C = f[y];
        if (Gn(e.emitsOptions, C))
          continue;
        const T = t[C];
        if (u)
          if (L(r, C))
            T !== r[C] && (r[C] = T, g = !0);
          else {
            const D = Pe(C);
            i[D] = Ss(
              u,
              o,
              D,
              T,
              e,
              !1
            );
          }
        else
          T !== r[C] && (r[C] = T, g = !0);
      }
    }
  } else {
    Cr(e, t, i, r) && (g = !0);
    let f;
    for (const y in o)
      (!t || // for camelCase
      !L(t, y) && // it's possible the original props was passed in as kebab-case
      // and converted to camelCase (#955)
      ((f = At(y)) === y || !L(t, f))) && (u ? n && // for camelCase
      (n[y] !== void 0 || // for kebab-case
      n[f] !== void 0) && (i[y] = Ss(
        u,
        o,
        y,
        void 0,
        e,
        !0
      )) : delete i[y]);
    if (r !== o)
      for (const y in r)
        (!t || !L(t, y)) && (delete r[y], g = !0);
  }
  g && tt(e.attrs, "set", "");
}
function Cr(e, t, n, s) {
  const [i, r] = e.propsOptions;
  let l = !1, o;
  if (t)
    for (let u in t) {
      if (zt(u))
        continue;
      const g = t[u];
      let f;
      i && L(i, f = Pe(u)) ? !r || !r.includes(f) ? n[f] = g : (o || (o = {}))[f] = g : Gn(e.emitsOptions, u) || (!(u in s) || g !== s[u]) && (s[u] = g, l = !0);
    }
  if (r) {
    const u = /* @__PURE__ */ H(n), g = o || z;
    for (let f = 0; f < r.length; f++) {
      const y = r[f];
      n[y] = Ss(
        i,
        u,
        y,
        g[y],
        e,
        !L(g, y)
      );
    }
  }
  return l;
}
function Ss(e, t, n, s, i, r) {
  const l = e[n];
  if (l != null) {
    const o = L(l, "default");
    if (o && s === void 0) {
      const u = l.default;
      if (l.type !== Function && !l.skipFactory && F(u)) {
        const { propsDefaults: g } = i;
        if (n in g)
          s = g[n];
        else {
          const f = pn(i);
          s = g[n] = u.call(
            null,
            t
          ), f();
        }
      } else
        s = u;
      i.ce && i.ce._setProp(n, s);
    }
    l[
      0
      /* shouldCast */
    ] && (r && !o ? s = !1 : l[
      1
      /* shouldCastTrue */
    ] && (s === "" || s === At(n)) && (s = !0));
  }
  return s;
}
const bo = /* @__PURE__ */ new WeakMap();
function Tr(e, t, n = !1) {
  const s = n ? bo : t.propsCache, i = s.get(e);
  if (i)
    return i;
  const r = e.props, l = {}, o = [];
  let u = !1;
  if (!F(e)) {
    const f = (y) => {
      u = !0;
      const [C, T] = Tr(y, t, !0);
      oe(l, C), T && o.push(...T);
    };
    !n && t.mixins.length && t.mixins.forEach(f), e.extends && f(e.extends), e.mixins && e.mixins.forEach(f);
  }
  if (!r && !u)
    return K(e) && s.set(e, bt), bt;
  if (M(r))
    for (let f = 0; f < r.length; f++) {
      const y = Pe(r[f]);
      fi(y) && (l[y] = z);
    }
  else if (r)
    for (const f in r) {
      const y = Pe(f);
      if (fi(y)) {
        const C = r[f], T = l[y] = M(C) || F(C) ? { type: C } : oe({}, C), D = T.type;
        let A = !1, J = !0;
        if (M(D))
          for (let W = 0; W < D.length; ++W) {
            const j = D[W], V = F(j) && j.name;
            if (V === "Boolean") {
              A = !0;
              break;
            } else V === "String" && (J = !1);
          }
        else
          A = F(D) && D.name === "Boolean";
        T[
          0
          /* shouldCast */
        ] = A, T[
          1
          /* shouldCastTrue */
        ] = J, (A || L(T, "default")) && o.push(y);
      }
    }
  const g = [l, o];
  return K(e) && s.set(e, g), g;
}
function fi(e) {
  return e[0] !== "$" && !zt(e);
}
const Vs = (e) => e === "_" || e === "_ctx" || e === "$stable", Ls = (e) => M(e) ? e.map(Ke) : [Ke(e)], xo = (e, t, n) => {
  if (t._n)
    return t;
  const s = Nl((...i) => Ls(t(...i)), n);
  return s._c = !1, s;
}, Ar = (e, t, n) => {
  const s = e._ctx;
  for (const i in e) {
    if (Vs(i)) continue;
    const r = e[i];
    if (F(r))
      t[i] = xo(i, r, s);
    else if (r != null) {
      const l = Ls(r);
      t[i] = () => l;
    }
  }
}, Er = (e, t) => {
  const n = Ls(t);
  e.slots.default = () => n;
}, Or = (e, t, n) => {
  for (const s in t)
    (n || !Vs(s)) && (e[s] = t[s]);
}, wo = (e, t, n) => {
  const s = e.slots = wr();
  if (e.vnode.shapeFlag & 32) {
    const i = t._;
    i ? (Or(s, t, n), n && Ni(s, "_", i, !0)) : Ar(t, s);
  } else t && Er(e, t);
}, So = (e, t, n) => {
  const { vnode: s, slots: i } = e;
  let r = !0, l = z;
  if (s.shapeFlag & 32) {
    const o = t._;
    o ? n && o === 1 ? r = !1 : Or(i, t, n) : (r = !t.$stable, Ar(t, i)), l = t;
  } else t && (Er(e, t), l = { default: 1 });
  if (r)
    for (const o in i)
      !Vs(o) && l[o] == null && delete i[o];
}, pe = Oo;
function Co(e) {
  return To(e);
}
function To(e, t) {
  const n = Un();
  n.__VUE__ = !0;
  const {
    insert: s,
    remove: i,
    patchProp: r,
    createElement: l,
    createText: o,
    createComment: u,
    setText: g,
    setElementText: f,
    parentNode: y,
    nextSibling: C,
    setScopeId: T = qe,
    insertStaticContent: D
  } = e, A = (c, d, m, x = null, p = null, a = null, h = void 0, v = null, w = !!d.dynamicChildren) => {
    if (c === d)
      return;
    c && !Ht(c, d) && (x = Ot(c), de(c, p, a, !0), c = null), d.patchFlag === -2 && (w = !1, d.dynamicChildren = null), d.dynamicChildren && c && c.dynamicChildren && c.dynamicChildren.hasOnce && (d.dynamicChildren === bt && (d.dynamicChildren = []), d.dynamicChildren.hasOnce = !0);
    const { type: b, ref: O, shapeFlag: S } = d;
    switch (b) {
      case Yn:
        J(c, d, m, x);
        break;
      case ke:
        W(c, d, m, x);
        break;
      case cs:
        c == null && j(d, m, x, h);
        break;
      case Y:
        dt(
          c,
          d,
          m,
          x,
          p,
          a,
          h,
          v,
          w
        );
        break;
      default:
        S & 1 ? X(
          c,
          d,
          m,
          x,
          p,
          a,
          h,
          v,
          w
        ) : S & 6 ? rt(
          c,
          d,
          m,
          x,
          p,
          a,
          h,
          v,
          w
        ) : (S & 64 || S & 128) && b.process(
          c,
          d,
          m,
          x,
          p,
          a,
          h,
          v,
          w,
          ht
        );
    }
    O != null && p ? Yt(O, c && c.ref, a, d || c, !d) : O == null && c && c.ref != null && Yt(c.ref, null, a, c, !0);
  }, J = (c, d, m, x) => {
    if (c == null)
      s(
        d.el = o(d.children),
        m,
        x
      );
    else {
      const p = d.el = c.el;
      d.children !== c.children && g(p, d.children);
    }
  }, W = (c, d, m, x) => {
    c == null ? s(
      d.el = u(d.children || ""),
      m,
      x
    ) : d.el = c.el;
  }, j = (c, d, m, x) => {
    [c.el, c.anchor] = D(
      c.children,
      d,
      m,
      x,
      c.el,
      c.anchor
    );
  }, V = ({ el: c, anchor: d }, m, x) => {
    let p;
    for (; c && c !== d; )
      p = C(c), s(c, m, x), c = p;
    s(d, m, x);
  }, E = ({ el: c, anchor: d }) => {
    let m;
    for (; c && c !== d; )
      m = C(c), i(c), c = m;
    i(d);
  }, X = (c, d, m, x, p, a, h, v, w) => {
    if (d.type === "svg" ? h = "svg" : d.type === "math" && (h = "mathml"), c == null)
      be(
        d,
        m,
        x,
        p,
        a,
        h,
        v,
        w
      );
    else {
      const b = c.el && c.el._isVueCE ? c.el : null;
      try {
        b && b._beginPatch(), it(
          c,
          d,
          p,
          a,
          h,
          v,
          w
        );
      } finally {
        b && b._endPatch();
      }
    }
  }, be = (c, d, m, x, p, a, h, v) => {
    let w, b;
    const { props: O, shapeFlag: S, transition: P, dirs: R } = c;
    if (w = c.el = l(
      c.type,
      a,
      O && O.is,
      O
    ), S & 8 ? f(w, c.children) : S & 16 && Ae(
      c.children,
      w,
      null,
      x,
      p,
      os(c, a),
      h,
      v
    ), R && mt(c, null, x, "created"), he(w, c, c.scopeId, h, x), O) {
      for (const q in O)
        q !== "value" && !zt(q) && r(w, q, null, O[q], a, x);
      "value" in O && r(w, "value", null, O.value, a), (b = O.onVnodeBeforeMount) && Ve(b, x, c);
    }
    R && mt(c, null, x, "beforeMount");
    const $ = Ao(p, P);
    $ && P.beforeEnter(w), s(w, d, m), ((b = O && O.onVnodeMounted) || $ || R) && pe(() => {
      b && Ve(b, x, c), $ && P.enter(w), R && mt(c, null, x, "mounted");
    }, p);
  }, he = (c, d, m, x, p) => {
    if (m && T(c, m), x)
      for (let a = 0; a < x.length; a++)
        T(c, x[a]);
    if (p) {
      let a = p.subTree;
      if (d === a || Ir(a.type) && (a.ssContent === d || a.ssFallback === d)) {
        const h = p.vnode;
        he(
          c,
          h,
          h.scopeId,
          h.slotScopeIds,
          p.parent
        );
      }
    }
  }, Ae = (c, d, m, x, p, a, h, v, w = 0) => {
    for (let b = w; b < c.length; b++) {
      const O = c[b] = v ? et(c[b]) : Ke(c[b]);
      A(
        null,
        O,
        d,
        m,
        x,
        p,
        a,
        h,
        v
      );
    }
  }, it = (c, d, m, x, p, a, h) => {
    const v = d.el = c.el;
    let { patchFlag: w, dynamicChildren: b, dirs: O } = d;
    w |= c.patchFlag & 16;
    const S = c.props || z, P = d.props || z;
    let R;
    if (m && yt(m, !1), (R = P.onVnodeBeforeUpdate) && Ve(R, m, d, c), O && mt(d, c, m, "beforeUpdate"), m && yt(m, !0), // #6385 the old vnode may be a user-wrapped non-isomorphic block
    // Force full diff when block metadata is unstable.
    b && (!c.dynamicChildren || c.dynamicChildren.length !== b.length) && (w = 0, h = !1, b = null), (S.innerHTML && P.innerHTML == null || S.textContent && P.textContent == null) && f(v, ""), b ? Re(
      c.dynamicChildren,
      b,
      v,
      m,
      x,
      os(d, p),
      a
    ) : h || U(
      c,
      d,
      v,
      null,
      m,
      x,
      os(d, p),
      a,
      !1
    ), w > 0) {
      if (w & 16)
        at(v, S, P, m, p);
      else if (w & 2 && S.class !== P.class && r(v, "class", null, P.class, p), w & 4 && r(v, "style", S.style, P.style, p), w & 8) {
        const $ = d.dynamicProps;
        for (let q = 0; q < $.length; q++) {
          const B = $[q], te = S[B], se = P[B];
          (se !== te || B === "value") && r(v, B, te, se, p, m);
        }
      }
      w & 1 && c.children !== d.children && f(v, d.children);
    } else !h && b == null && at(v, S, P, m, p);
    ((R = P.onVnodeUpdated) || O) && pe(() => {
      R && Ve(R, m, d, c), O && mt(d, c, m, "updated");
    }, x);
  }, Re = (c, d, m, x, p, a, h) => {
    for (let v = 0; v < d.length; v++) {
      const w = c[v], b = d[v], O = w.el || Cs(w), S = (
        // oldVNode may be an errored async setup() component inside Suspense
        // which will not have a mounted element
        O && // - In the case of a Fragment, we need to provide the actual parent
        // of the Fragment itself so it can move its children.
        (w.type === Y || // - In the case of different nodes, there is going to be a replacement
        // which also requires the correct parent container
        !Ht(w, b) || // - In the case of a component, it could contain anything.
        w.shapeFlag & 198) ? y(O) : (
          // In other cases, the parent container is not actually used so we
          // just pass the block element here to avoid a DOM parentNode call.
          m
        )
      );
      A(
        w,
        b,
        S,
        null,
        x,
        p,
        a,
        h,
        !0
      );
    }
  }, at = (c, d, m, x, p) => {
    if (d !== m) {
      if (d !== z)
        for (const a in d)
          !zt(a) && !(a in m) && r(
            c,
            a,
            d[a],
            null,
            p,
            x
          );
      for (const a in m) {
        if (zt(a)) continue;
        const h = m[a], v = d[a];
        h !== v && a !== "value" && r(c, a, v, h, p, x);
      }
      "value" in m && r(c, "value", d.value, m.value, p);
    }
  }, dt = (c, d, m, x, p, a, h, v, w) => {
    const b = d.el = c ? c.el : o(""), O = d.anchor = c ? c.anchor : o("");
    let { patchFlag: S, dynamicChildren: P, slotScopeIds: R } = d;
    R && (v = v ? v.concat(R) : R), c == null ? (s(b, m, x), s(O, m, x), Ae(
      // #10007
      // such fragment like `<></>` will be compiled into
      // a fragment which doesn't have a children.
      // In this case fallback to an empty array
      d.children || [],
      m,
      O,
      p,
      a,
      h,
      v,
      w
    )) : S > 0 && S & 64 && P && // #2715 the previous fragment could've been a BAILed one as a result
    // of renderSlot() with no valid children
    c.dynamicChildren && c.dynamicChildren.length === P.length ? (Re(
      c.dynamicChildren,
      P,
      m,
      p,
      a,
      h,
      v
    ), // #2080 if the stable fragment has a key, it's a <template v-for> that may
    //  get moved around. Make sure all root level vnodes inherit el.
    // #2134 or if it's a component root, it may also get moved around
    // as the component is being moved.
    (d.key != null || p && d === p.subTree) && Pr(
      c,
      d,
      !0
      /* shallow */
    )) : U(
      c,
      d,
      m,
      O,
      p,
      a,
      h,
      v,
      w
    );
  }, rt = (c, d, m, x, p, a, h, v, w) => {
    d.slotScopeIds = v, c == null ? d.shapeFlag & 512 ? p.ctx.activate(
      d,
      m,
      x,
      h,
      w
    ) : Et(
      d,
      m,
      x,
      p,
      a,
      h,
      w
    ) : hn(c, d, w);
  }, Et = (c, d, m, x, p, a, h) => {
    const v = c.component = Do(
      c,
      x,
      p
    );
    if ($s(c) && (v.ctx.renderer = ht), jo(v, !1, h), v.asyncDep) {
      if (p && p.registerDep(
        v,
        ne,
        h,
        a
      ), !c.el) {
        const w = v.subTree = _e(ke);
        W(null, w, d, m), c.placeholder = w.el;
      }
    } else
      ne(
        v,
        c,
        d,
        m,
        p,
        a,
        h
      );
  }, hn = (c, d, m) => {
    const x = d.component = c.component;
    if (mo(c, d, m))
      if (x.asyncDep && !x.asyncResolved) {
        d.el = c.el, d.placeholder = c.placeholder, Z(x, d, m);
        return;
      } else
        x.next = d, x.update();
    else
      d.el = c.el, d.placeholder = c.placeholder, x.vnode = d;
  }, ne = (c, d, m, x, p, a, h) => {
    const v = () => {
      if (c.isMounted) {
        let { next: S, bu: P, u: R, parent: $, vnode: q } = c;
        {
          const Ne = Mr(c);
          if (Ne) {
            S && (S.el = q.el, Z(c, S, h)), Ne.asyncDep.then(() => {
              pe(() => {
                c.isUnmounted || b();
              }, p);
            });
            return;
          }
        }
        let B = S, te;
        yt(c, !1), S ? (S.el = q.el, Z(c, S, h)) : S = q, P && bn(P), (te = S.props && S.props.onVnodeBeforeUpdate) && Ve(te, $, S, q), yt(c, !0);
        const se = ci(c), De = c.subTree;
        c.subTree = se, A(
          De,
          se,
          // parent may have changed if it's in a teleport
          y(De.el),
          // anchor may have changed if it's in a fragment
          Ot(De),
          c,
          p,
          a
        ), S.el = se.el, B === null && yo(c, se.el), R && pe(R, p), (te = S.props && S.props.onVnodeUpdated) && pe(
          () => Ve(te, $, S, q),
          p
        );
      } else {
        let S;
        const { el: P, props: R } = d, { bm: $, m: q, parent: B, root: te, type: se } = c, De = Zt(d);
        yt(c, !1), $ && bn($), !De && (S = R && R.onVnodeBeforeMount) && Ve(S, B, d), yt(c, !0);
        {
          te.ce && te.ce._hasShadowRoot() && te.ce._injectChildStyle(
            se,
            c.parent ? c.parent.type : void 0
          );
          const Ne = c.subTree = ci(c);
          A(
            null,
            Ne,
            m,
            x,
            c,
            p,
            a
          ), d.el = Ne.el;
        }
        if (q && pe(q, p), !De && (S = R && R.onVnodeMounted)) {
          const Ne = d;
          pe(
            () => Ve(S, B, Ne),
            p
          );
        }
        (d.shapeFlag & 256 || B && Zt(B.vnode) && B.vnode.shapeFlag & 256) && c.a && pe(c.a, p), c.isMounted = !0, d = m = x = null;
      }
    };
    c.scope.on();
    const w = c.effect = new Li(v);
    c.scope.off();
    const b = c.update = w.run.bind(w), O = c.job = w.runIfDirty.bind(w);
    O.i = c, O.id = c.uid, w.scheduler = () => js(O), yt(c, !0), b();
  }, Z = (c, d, m) => {
    d.component = c;
    const x = c.vnode.props;
    c.vnode = d, c.next = null, _o(c, d.props, x, m), So(c, d.children, m), Je(), rr(c), Ge();
  }, U = (c, d, m, x, p, a, h, v, w = !1) => {
    const b = c && c.children, O = c ? c.shapeFlag : 0, S = d.children, { patchFlag: P, shapeFlag: R } = d;
    if (P > 0) {
      if (P & 128) {
        Ee(
          b,
          S,
          m,
          x,
          p,
          a,
          h,
          v,
          w
        );
        return;
      } else if (P & 256) {
        Ze(
          b,
          S,
          m,
          x,
          p,
          a,
          h,
          v,
          w
        );
        return;
      }
    }
    R & 8 ? (O & 16 && Fe(b, p, a), S !== b && f(m, S)) : O & 16 ? R & 16 ? Ee(
      b,
      S,
      m,
      x,
      p,
      a,
      h,
      v,
      w
    ) : Fe(b, p, a, !0) : (O & 8 && f(m, ""), R & 16 && Ae(
      S,
      m,
      x,
      p,
      a,
      h,
      v,
      w
    ));
  }, Ze = (c, d, m, x, p, a, h, v, w) => {
    c = c || bt, d = d || bt;
    const b = c.length, O = d.length, S = Math.min(b, O);
    let P;
    for (P = 0; P < S; P++) {
      const R = d[P] = w ? et(d[P]) : Ke(d[P]);
      A(
        c[P],
        R,
        m,
        null,
        p,
        a,
        h,
        v,
        w
      );
    }
    b > O ? Fe(
      c,
      p,
      a,
      !0,
      !1,
      S
    ) : Ae(
      d,
      m,
      x,
      p,
      a,
      h,
      v,
      w,
      S
    );
  }, Ee = (c, d, m, x, p, a, h, v, w) => {
    let b = 0;
    const O = d.length;
    let S = c.length - 1, P = O - 1;
    for (; b <= S && b <= P; ) {
      const R = c[b], $ = d[b] = w ? et(d[b]) : Ke(d[b]);
      if (Ht(R, $))
        A(
          R,
          $,
          m,
          null,
          p,
          a,
          h,
          v,
          w
        );
      else
        break;
      b++;
    }
    for (; b <= S && b <= P; ) {
      const R = c[S], $ = d[P] = w ? et(d[P]) : Ke(d[P]);
      if (Ht(R, $))
        A(
          R,
          $,
          m,
          null,
          p,
          a,
          h,
          v,
          w
        );
      else
        break;
      S--, P--;
    }
    if (b > S) {
      if (b <= P) {
        const R = P + 1, $ = R < O ? d[R].el : x;
        for (; b <= P; )
          A(
            null,
            d[b] = w ? et(d[b]) : Ke(d[b]),
            m,
            $,
            p,
            a,
            h,
            v,
            w
          ), b++;
      }
    } else if (b > P)
      for (; b <= S; )
        de(c[b], p, a, !0), b++;
    else {
      const R = b, $ = b, q = /* @__PURE__ */ new Map();
      for (b = $; b <= P; b++) {
        const ge = d[b] = w ? et(d[b]) : Ke(d[b]);
        ge.key != null && q.set(ge.key, b);
      }
      let B, te = 0;
      const se = P - $ + 1;
      let De = !1, Ne = 0;
      const Vt = new Array(se);
      for (b = 0; b < se; b++) Vt[b] = 0;
      for (b = R; b <= S; b++) {
        const ge = c[b];
        if (te >= se) {
          de(ge, p, a, !0);
          continue;
        }
        let je;
        if (ge.key != null)
          je = q.get(ge.key);
        else
          for (B = $; B <= P; B++)
            if (Vt[B - $] === 0 && Ht(ge, d[B])) {
              je = B;
              break;
            }
        je === void 0 ? de(ge, p, a, !0) : (Vt[je - $] = b + 1, je >= Ne ? Ne = je : De = !0, A(
          ge,
          d[je],
          m,
          null,
          p,
          a,
          h,
          v,
          w
        ), te++);
      }
      const qs = De ? Eo(Vt) : bt;
      for (B = qs.length - 1, b = se - 1; b >= 0; b--) {
        const ge = $ + b, je = d[ge], zs = d[ge + 1], Js = ge + 1 < O ? (
          // #13559, #14173 fallback to el placeholder for unresolved async component
          zs.el || Cs(zs)
        ) : x;
        Vt[b] === 0 ? A(
          null,
          je,
          m,
          Js,
          p,
          a,
          h,
          v,
          w
        ) : De && (B < 0 || b !== qs[B] ? xe(je, m, Js, 2) : B--);
      }
    }
  }, xe = (c, d, m, x, p = null) => {
    const { el: a, type: h, transition: v, children: w, shapeFlag: b } = c;
    if (b & 6) {
      xe(c.component.subTree, d, m, x);
      return;
    }
    if (b & 128) {
      c.suspense.move(d, m, x);
      return;
    }
    if (b & 64) {
      h.move(c, d, m, ht);
      return;
    }
    if (h === Y) {
      s(a, d, m);
      for (let S = 0; S < w.length; S++)
        xe(w[S], d, m, x);
      s(c.anchor, d, m);
      return;
    }
    if (h === cs) {
      V(c, d, m);
      return;
    }
    if (x !== 2 && b & 1 && v)
      if (x === 0)
        v.persisted && !a[rs] ? s(a, d, m) : (v.beforeEnter(a), s(a, d, m), pe(() => v.enter(a), p));
      else {
        const { leave: S, delayLeave: P, afterLeave: R } = v, $ = () => {
          c.ctx.isUnmounted ? i(a) : s(a, d, m);
        }, q = () => {
          const B = a._isLeaving || !!a[rs];
          a._isLeaving && a[rs](
            !0
            /* cancelled */
          ), v.persisted && !B ? $() : S(a, () => {
            $(), R && R();
          });
        };
        P ? P(a, $, q) : q();
      }
    else
      s(a, d, m);
  }, de = (c, d, m, x = !1, p = !1) => {
    const {
      type: a,
      props: h,
      ref: v,
      children: w,
      dynamicChildren: b,
      shapeFlag: O,
      patchFlag: S,
      dirs: P,
      cacheIndex: R,
      memo: $
    } = c;
    if ((S === -2 || b && b.hasOnce) && (p = !1), v != null && (Je(), Yt(v, null, m, c, !0), Ge()), R != null && (!c.ctx || c.ctx === d) && (d.renderCache[R] = void 0), O & 256) {
      d.ctx.deactivate(c);
      return;
    }
    const q = O & 1 && P, B = !Zt(c);
    let te;
    if (B && (te = h && h.onVnodeBeforeUnmount) && Ve(te, d, c), O & 6)
      Xn(c.component, m, x);
    else {
      if (O & 128) {
        c.suspense.unmount(m, x);
        return;
      }
      q && mt(c, null, d, "beforeUnmount"), O & 64 ? c.type.remove(
        c,
        d,
        m,
        ht,
        x
      ) : b && // #5154
      // when v-once is used inside a block, setBlockTracking(-1) marks the
      // parent block with hasOnce: true
      // so that it doesn't take the fast path during unmount - otherwise
      // components nested in v-once are never unmounted.
      !b.hasOnce && // #1153: fast path should not be taken for non-stable (v-for) fragments
      (a !== Y || S > 0 && S & 64) ? Fe(
        b,
        d,
        m,
        !1,
        !0
      ) : (a === Y && S & 384 || !p && O & 16) && Fe(w, d, m), x && jt(c);
    }
    const se = $ != null && R == null;
    (B && (te = h && h.onVnodeUnmounted) || q || se) && pe(() => {
      te && Ve(te, d, c), q && mt(c, null, d, "unmounted"), se && (c.el = null);
    }, m);
  }, jt = (c) => {
    const { type: d, el: m, anchor: x, transition: p } = c, a = d === Y;
    if (a && !p) {
      pt(m, x);
      return;
    }
    if (d === cs) {
      E(c), p && !p.persisted && p.afterLeave && p.afterLeave();
      return;
    }
    const h = a ? _s(c) : c, v = () => {
      a ? y(m) && pt(m, x) : i(m), p && !p.persisted && p.afterLeave && p.afterLeave();
    };
    if (h && h.shapeFlag & 1 && p && !p.persisted) {
      const { leave: w, delayLeave: b } = p, O = h.el, S = () => w(O, v);
      b ? b(O, v, S) : S();
    } else
      v();
  }, pt = (c, d) => {
    let m;
    for (; c !== d; )
      m = C(c), i(c), c = m;
    i(d);
  }, Xn = (c, d, m) => {
    const { bum: x, scope: p, job: a, subTree: h, um: v, m: w, a: b } = c;
    ai(w), ai(b), x && bn(x), p.stop(), a ? (a.flags |= 8, de(h, c, d, m)) : c.vnode.el && h && (h.transition = c.vnode.transition, de(h, c, d, m)), v && pe(v, d), pe(() => {
      c.isUnmounted = !0;
    }, d);
  }, Fe = (c, d, m, x = !1, p = !1, a = 0) => {
    for (let h = a; h < c.length; h++)
      de(c[h], d, m, x, p);
  }, Ot = (c) => {
    if (c.shapeFlag & 6)
      return Ot(c.component.subTree);
    if (c.shapeFlag & 128)
      return c.suspense.next();
    const d = C(c.anchor || c.el), m = d && d[Hl];
    return m ? C(m) : d;
  }, $t = (c, d, m) => {
    const x = c && d._vnode ? void 0 : c && c.component ? c.component.uid : Fo();
    Dl(() => {
      c == null ? d._vnode && de(d._vnode, null, null, !0) : A(
        d._vnode || null,
        c,
        d,
        null,
        null,
        null,
        m
      ), d._vnode = c;
    }, x);
  }, ht = {
    p: A,
    um: de,
    m: xe,
    r: jt,
    mt: Et,
    mc: Ae,
    pc: U,
    pbc: Re,
    n: Ot,
    o: e
  };
  return {
    render: $t,
    hydrate: void 0,
    createApp: uo($t)
  };
}
function os({ type: e, props: t }, n) {
  return n === "svg" && e === "foreignObject" || n === "mathml" && e === "annotation-xml" && t && t.encoding && t.encoding.includes("html") ? void 0 : n;
}
function yt({ effect: e, job: t }, n) {
  n ? (e.flags |= 32, t.flags |= 4) : (e.flags &= -33, t.flags &= -5);
}
function Ao(e, t) {
  return (!e || e && !e.pendingBranch) && t && !t.persisted;
}
function Pr(e, t, n = !1) {
  const s = e.children, i = t.children;
  if (M(s) && M(i))
    for (let r = 0; r < s.length; r++) {
      const l = s[r];
      let o = i[r];
      o.shapeFlag & 1 && !o.dynamicChildren && ((o.patchFlag <= 0 || o.patchFlag === 32) && (o = i[r] = et(i[r]), o.el = l.el), !n && o.patchFlag !== -2 && Pr(l, o)), o.type === Yn && (o.patchFlag === -1 && (o = i[r] = et(o)), o.el = l.el), o.type === ke && !o.el && (o.el = l.el);
    }
}
function Eo(e) {
  const t = e.slice(), n = [0];
  let s, i, r, l, o;
  const u = e.length;
  for (s = 0; s < u; s++) {
    const g = e[s];
    if (g !== 0) {
      if (i = n[n.length - 1], e[i] < g) {
        t[s] = i, n.push(s);
        continue;
      }
      for (r = 0, l = n.length - 1; r < l; )
        o = r + l >> 1, e[n[o]] < g ? r = o + 1 : l = o;
      g < e[n[r]] && (r > 0 && (t[s] = n[r - 1]), n[r] = s);
    }
  }
  for (r = n.length, l = n[r - 1]; r-- > 0; )
    n[r] = l, l = t[l];
  return n;
}
function Mr(e) {
  const t = e.subTree.component;
  if (t)
    return t.asyncDep && !t.asyncResolved ? t : Mr(t);
}
function ai(e) {
  if (e)
    for (let t = 0; t < e.length; t++)
      e[t].flags |= 8;
}
function Cs(e) {
  if (e.placeholder)
    return e.placeholder;
  const t = e.component;
  return t ? Cs(t.subTree) : null;
}
const Ir = (e) => e.__isSuspense;
function Oo(e, t) {
  t && t.pendingBranch ? M(e) ? t.effects.push(...e) : t.effects.push(e) : Fl(e);
}
const Y = /* @__PURE__ */ Symbol.for("v-fgt"), Yn = /* @__PURE__ */ Symbol.for("v-txt"), ke = /* @__PURE__ */ Symbol.for("v-cmt"), cs = /* @__PURE__ */ Symbol.for("v-stc"), Ct = [];
let ve = null;
function I(e = !1) {
  Ct.push(ve = e ? null : []);
}
function kr() {
  Ct.pop(), ve = Ct[Ct.length - 1] || null;
}
let ln = 1;
function In(e, t = !1) {
  ln += e, e < 0 && ve && t && (ve.hasOnce = !0);
}
function Rr(e) {
  return e.dynamicChildren = ln > 0 ? ve || bt : null, kr(), ln > 0 && ve && ve.push(e), e;
}
function k(e, t, n, s, i, r) {
  return Rr(
    _(
      e,
      t,
      n,
      s,
      i,
      r,
      !0
    )
  );
}
function Po(e, t, n, s, i) {
  return Rr(
    _e(
      e,
      t,
      n,
      s,
      i,
      !0
    )
  );
}
function on(e) {
  return e ? e.__v_isVNode === !0 : !1;
}
function Ht(e, t) {
  return e.type === t.type && e.key === t.key;
}
const Fr = ({ key: e }) => e ?? null, wn = ({
  ref: e,
  ref_key: t,
  ref_for: n
}) => (typeof e == "number" && (e = "" + e), e != null ? Q(e) || /* @__PURE__ */ le(e) || F(e) ? { i: Se, r: e, k: t, f: !!n } : e : null);
function _(e, t = null, n = null, s = 0, i = null, r = e === Y ? 0 : 1, l = !1, o = !1) {
  const u = {
    __v_isVNode: !0,
    __v_skip: !0,
    type: e,
    props: t,
    key: t && Fr(t),
    ref: t && wn(t),
    scopeId: cr,
    slotScopeIds: null,
    children: n,
    component: null,
    suspense: null,
    ssContent: null,
    ssFallback: null,
    dirs: null,
    transition: null,
    el: null,
    anchor: null,
    target: null,
    targetStart: null,
    targetAnchor: null,
    staticCount: 0,
    shapeFlag: r,
    patchFlag: s,
    dynamicProps: i,
    dynamicChildren: null,
    appContext: null,
    ctx: Se
  };
  return o ? (kn(u, n), r & 128 && e.normalize(u)) : n && (u.shapeFlag |= Q(n) ? 8 : 16), ln > 0 && // avoid a block node from tracking itself
  !l && // has current parent block
  ve && // presence of a patch flag indicates this node needs patching on updates.
  // component nodes also should always be patched, because even if the
  // component doesn't need to update, it needs to persist the instance on to
  // the next vnode so that it can be properly unmounted later.
  (u.patchFlag > 0 || r & 6) && // the EVENTS flag is only for hydration and if it is the only flag, the
  // vnode should not be considered dynamic due to handler caching.
  u.patchFlag !== 32 && ve.push(u), u;
}
const _e = Mo;
function Mo(e, t = null, n = null, s = 0, i = null, r = !1) {
  if ((!e || e === to) && (e = ke), on(e)) {
    const o = Nt(
      e,
      t,
      !0
      /* mergeRef: true */
    );
    return n && kn(o, n), ln > 0 && !r && ve && (o.shapeFlag & 6 ? ve[ve.indexOf(e)] = o : ve.push(o)), o.patchFlag = -2, o;
  }
  if (Ho(e) && (e = e.__vccOpts), t) {
    t = Io(t);
    let { class: o, style: u } = t;
    o && !Q(o) && (t.class = Kn(o)), K(u) && (/* @__PURE__ */ Ns(u) && !M(u) && (u = oe({}, u)), t.style = tn(u));
  }
  const l = Q(e) ? 1 : Ir(e) ? 128 : zn(e) ? 64 : K(e) ? 4 : F(e) ? 2 : 0;
  return _(
    e,
    t,
    n,
    s,
    i,
    l,
    r,
    !0
  );
}
function Io(e) {
  return e ? /* @__PURE__ */ Ns(e) || Sr(e) ? oe({}, e) : e : null;
}
function Nt(e, t, n = !1, s = !1) {
  const { props: i, ref: r, patchFlag: l, children: o, transition: u } = e, g = t ? ko(i || {}, t) : i, f = {
    __v_isVNode: !0,
    __v_skip: !0,
    type: e.type,
    props: g,
    key: g && Fr(g),
    ref: t && t.ref ? (
      // #2078 in the case of <component :is="vnode" ref="extra"/>
      // if the vnode itself already has a ref, cloneVNode will need to merge
      // the refs so the single vnode can be set on multiple refs
      n && r ? M(r) ? r.concat(wn(t)) : [r, wn(t)] : wn(t)
    ) : r,
    scopeId: e.scopeId,
    slotScopeIds: e.slotScopeIds,
    children: o,
    target: e.target,
    targetStart: e.targetStart,
    targetAnchor: e.targetAnchor,
    staticCount: e.staticCount,
    shapeFlag: e.shapeFlag,
    // if the vnode is cloned with extra props, we can no longer assume its
    // existing patch flag to be reliable and need to add the FULL_PROPS flag.
    // note: preserve flag for fragments since they use the flag for children
    // fast paths only.
    patchFlag: t && e.type !== Y ? l === -1 ? 16 : l | 16 : l,
    dynamicProps: e.dynamicProps,
    dynamicChildren: e.dynamicChildren,
    appContext: e.appContext,
    dirs: e.dirs,
    transition: u,
    // These should technically only be non-null on mounted VNodes. However,
    // they *should* be copied for kept-alive vnodes. So we just always copy
    // them since them being non-null during a mount doesn't affect the logic as
    // they will simply be overwritten.
    component: e.component,
    suspense: e.suspense,
    ssContent: e.ssContent && Nt(e.ssContent),
    ssFallback: e.ssFallback && Nt(e.ssFallback),
    placeholder: e.placeholder,
    el: e.el,
    anchor: e.anchor,
    ctx: e.ctx,
    ce: e.ce,
    cacheIndex: e.cacheIndex
  };
  return u && s && On(
    f,
    u.clone(f)
  ), f;
}
function me(e = " ", t = 0) {
  return _e(Yn, null, e, t);
}
function $e(e = "", t = !1) {
  return t ? (I(), Po(ke, null, e)) : _e(ke, null, e);
}
function Ke(e) {
  return e == null || typeof e == "boolean" ? _e(ke) : M(e) ? _e(
    Y,
    null,
    // #3666, avoid reference pollution when reusing vnode
    e.slice()
  ) : on(e) ? et(e) : _e(Yn, null, String(e));
}
function et(e) {
  return e.el === null && e.patchFlag !== -1 || e.memo ? e : Nt(e);
}
function kn(e, t) {
  let n = 0;
  const { shapeFlag: s } = e;
  if (t == null)
    t = null;
  else if (M(t))
    n = 16;
  else if (typeof t == "object")
    if (s & 65) {
      const i = t.default;
      i && (i._c && (i._d = !1), kn(e, i()), i._c && (i._d = !0));
      return;
    } else {
      n = 32;
      const i = t._;
      !i && !Sr(t) ? t._ctx = Se : i === 3 && Se && (Se.slots._ === 1 ? t._ = 1 : (t._ = 2, e.patchFlag |= 1024));
    }
  else if (F(t)) {
    if (s & 65) {
      kn(e, { default: t });
      return;
    }
    t = { default: t, _ctx: Se }, n = 32;
  } else
    t = String(t), s & 64 ? (n = 16, t = [me(t)]) : n = 8;
  e.children = t, e.shapeFlag |= n;
}
function ko(...e) {
  const t = {};
  for (let n = 0; n < e.length; n++) {
    const s = e[n];
    for (const i in s)
      if (i === "class")
        t.class !== s.class && (t.class = Kn([t.class, s.class]));
      else if (i === "style")
        t.style = tn([t.style, s.style]);
      else if ($n(i)) {
        const r = t[i], l = s[i];
        l && r !== l && !(M(r) && r.includes(l)) ? t[i] = r ? [].concat(r, l) : l : l == null && r == null && // mergeProps({ 'onUpdate:modelValue': undefined }) should not retain
        // the model listener.
        !Vn(i) && (t[i] = l);
      } else i !== "" && (t[i] = s[i]);
  }
  return t;
}
function Ve(e, t, n, s = null) {
  Ie(e, t, 7, [
    n,
    s
  ]);
}
const Ro = yr();
let Dr = 0;
function Fo() {
  return Dr;
}
function Do(e, t, n) {
  const s = e.type, i = (t ? t.appContext : e.appContext) || Ro, r = {
    uid: Dr++,
    vnode: e,
    type: s,
    parent: t,
    appContext: i,
    root: null,
    // to be immediately set
    next: null,
    subTree: null,
    // will be set synchronously right after creation
    effect: null,
    update: null,
    // will be set synchronously right after creation
    job: null,
    scope: new rl(
      !0
      /* detached */
    ),
    render: null,
    proxy: null,
    exposed: null,
    exposeProxy: null,
    withProxy: null,
    provides: t ? t.provides : Object.create(i.provides),
    ids: t ? t.ids : ["", 0, 0],
    accessCache: null,
    renderCache: [],
    // local resolved assets
    components: null,
    directives: null,
    // resolved props and emits options
    propsOptions: Tr(s, i),
    emitsOptions: vr(s, i),
    // emit
    emit: null,
    // to be set immediately
    emitted: null,
    // props default value
    propsDefaults: z,
    // inheritAttrs
    inheritAttrs: s.inheritAttrs,
    // state
    ctx: z,
    data: z,
    props: z,
    attrs: z,
    slots: z,
    refs: z,
    setupState: z,
    setupContext: null,
    // suspense related
    suspense: n,
    suspenseId: n ? n.pendingId : 0,
    asyncDep: null,
    asyncResolved: !1,
    // lifecycle hooks
    // not using enums here because it results in computed properties
    isMounted: !1,
    isUnmounted: !1,
    isDeactivated: !1,
    bc: null,
    c: null,
    bm: null,
    m: null,
    bu: null,
    u: null,
    um: null,
    bum: null,
    da: null,
    a: null,
    rtg: null,
    rtc: null,
    ec: null,
    sp: null
  };
  return r.ctx = { _: r }, r.root = t ? t.root : r, r.emit = ao.bind(null, r), e.ce && e.ce(r), r;
}
let ae = null;
const No = () => ae || Se;
let Rn, cn;
{
  const e = Un(), t = (n, s) => {
    let i;
    return (i = e[n]) || (i = e[n] = []), i.push(s), (r) => {
      i.length > 1 ? i.forEach((l) => l(r)) : i[0](r);
    };
  };
  Rn = t(
    "__VUE_INSTANCE_SETTERS__",
    (n) => ae = n
  ), cn = t(
    "__VUE_SSR_SETTERS__",
    (n) => un = n
  );
}
const pn = (e) => {
  const t = ae;
  return Rn(e), e.scope.on(), () => {
    e.scope.off(), Rn(t);
  };
}, di = () => {
  ae && ae.scope.off(), Rn(null);
};
function Nr(e) {
  return e.vnode.shapeFlag & 4;
}
let un = !1;
function jo(e, t = !1, n = !1) {
  t && cn(t);
  const { props: s, children: i } = e.vnode, r = Nr(e);
  vo(e, s, r, t), wo(e, i, n || t);
  const l = r ? $o(e, t) : void 0;
  return t && cn(!1), l;
}
function $o(e, t) {
  const n = e.type;
  e.accessCache = /* @__PURE__ */ Object.create(null), e.proxy = new Proxy(e.ctx, no);
  const { setup: s } = n;
  if (s) {
    Je();
    const i = e.setupContext = s.length > 1 ? Lo(e) : null, r = pn(e), l = dn(
      s,
      e,
      0,
      [
        e.props,
        i
      ]
    ), o = ki(l);
    if (Ge(), r(), (o || e.sp) && !Zt(e) && dr(e), o) {
      if (l.then(di, di), t)
        return l.then((u) => {
          cn(!0);
          try {
            pi(e, u, t);
          } finally {
            cn(!1);
          }
        }).catch((u) => {
          qn(u, e, 0);
        });
      e.asyncDep = l;
    } else
      pi(e, l);
  } else
    jr(e);
}
function pi(e, t, n) {
  F(t) ? e.type.__ssrInlineRender ? e.ssrRender = t : e.render = t : K(t) && (e.setupState = tr(t)), jr(e);
}
function jr(e, t, n) {
  const s = e.type;
  e.render || (e.render = s.render || qe);
  {
    const i = pn(e);
    Je();
    try {
      so(e);
    } finally {
      Ge(), i();
    }
  }
}
const Vo = {
  get(e, t) {
    return re(e, "get", ""), e[t];
  }
};
function Lo(e) {
  const t = (n) => {
    e.exposed = n || {};
  };
  return {
    attrs: new Proxy(e.attrs, Vo),
    slots: e.slots,
    emit: e.emit,
    expose: t
  };
}
function Zn(e) {
  return e.exposed ? e.exposeProxy || (e.exposeProxy = new Proxy(tr(Cl(e.exposed)), {
    get(t, n) {
      if (n in t)
        return t[n];
      if (n in Xt)
        return Xt[n](e);
    },
    has(t, n) {
      return n in t || n in Xt;
    }
  })) : e.proxy;
}
function Ho(e) {
  return F(e) && "__vccOpts" in e;
}
const ee = (e, t) => /* @__PURE__ */ Pl(e, t, un);
function Ut(e, t, n) {
  try {
    In(-1);
    const s = arguments.length;
    return s === 2 ? K(t) && !M(t) ? on(t) ? _e(e, null, [t]) : _e(e, t) : _e(e, null, t) : (s > 3 ? n = Array.prototype.slice.call(arguments, 2) : s === 3 && on(n) && (n = [n]), _e(e, t, n));
  } finally {
    In(1);
  }
}
const Uo = "3.5.44";
let Ts;
const hi = typeof window < "u" && window.trustedTypes;
if (hi)
  try {
    Ts = /* @__PURE__ */ hi.createPolicy("vue", {
      createHTML: (e) => e
    });
  } catch {
  }
const $r = Ts ? (e) => Ts.createHTML(e) : (e) => e, Ko = "http://www.w3.org/2000/svg", Bo = "http://www.w3.org/1998/Math/MathML", Qe = typeof document < "u" ? document : null, gi = Qe && /* @__PURE__ */ Qe.createElement("template"), Wo = {
  insert: (e, t, n) => {
    t.insertBefore(e, n || null);
  },
  remove: (e) => {
    const t = e.parentNode;
    t && t.removeChild(e);
  },
  createElement: (e, t, n, s) => {
    const i = t === "svg" ? Qe.createElementNS(Ko, e) : t === "mathml" ? Qe.createElementNS(Bo, e) : n ? Qe.createElement(e, { is: n }) : Qe.createElement(e);
    return e === "select" && s && s.multiple != null && i.setAttribute("multiple", s.multiple), i;
  },
  createText: (e) => Qe.createTextNode(e),
  createComment: (e) => Qe.createComment(e),
  setText: (e, t) => {
    e.nodeValue = t;
  },
  setElementText: (e, t) => {
    e.textContent = t;
  },
  parentNode: (e) => e.parentNode,
  nextSibling: (e) => e.nextSibling,
  querySelector: (e) => Qe.querySelector(e),
  setScopeId(e, t) {
    e.setAttribute(t, "");
  },
  // __UNSAFE__
  // Reason: innerHTML.
  // Static content here can only come from compiled templates.
  // As long as the user only uses trusted templates, this is safe.
  insertStaticContent(e, t, n, s, i, r) {
    const l = n ? n.previousSibling : t.lastChild;
    if (i && (i === r || i.nextSibling))
      for (; t.insertBefore(i.cloneNode(!0), n), !(i === r || !(i = i.nextSibling)); )
        ;
    else {
      gi.innerHTML = $r(
        s === "svg" ? `<svg>${e}</svg>` : s === "mathml" ? `<math>${e}</math>` : e
      );
      const o = gi.content;
      if (s === "svg" || s === "mathml") {
        const u = o.firstChild;
        for (; u.firstChild; )
          o.appendChild(u.firstChild);
        o.removeChild(u);
      }
      t.insertBefore(o, n);
    }
    return [
      // first
      l ? l.nextSibling : t.firstChild,
      // last
      n ? n.previousSibling : t.lastChild
    ];
  }
}, qo = /* @__PURE__ */ Symbol("_vtc");
function zo(e, t, n) {
  const s = e[qo];
  s && (t = (t ? [t, ...s] : [...s]).join(" ")), t == null ? e.removeAttribute("class") : n ? e.setAttribute("class", t) : e.className = t;
}
const mi = /* @__PURE__ */ Symbol("_vod"), Jo = /* @__PURE__ */ Symbol("_vsh"), Go = /* @__PURE__ */ Symbol(""), Yo = /(?:^|;)\s*display\s*:/;
function Zo(e, t, n) {
  const s = e.style, i = Q(n);
  let r = !1;
  if (n && !i) {
    if (t)
      if (Q(t))
        for (const l of t.split(";")) {
          const o = l.slice(0, l.indexOf(":")).trim();
          n[o] == null && Wt(s, o, "");
        }
      else
        for (const l in t)
          n[l] == null && Wt(s, l, "");
    for (const l in n) {
      l === "display" && (r = !0);
      const o = n[l];
      o != null ? Qo(
        e,
        l,
        !Q(t) && t ? t[l] : void 0,
        o
      ) || Wt(s, l, o) : Wt(s, l, "");
    }
  } else if (i) {
    if (t !== n) {
      const l = s[Go];
      l && (n += ";" + l), s.cssText = n, r = Yo.test(n);
    }
  } else t && e.removeAttribute("style");
  mi in e && ((!i || t !== n) && (e[mi] = r ? s.display : ""), e[Jo] && (s.display = "none"));
}
const vn = /\s*!important$/;
function Wt(e, t, n) {
  if (M(n))
    n.forEach((s) => Wt(e, t, s));
  else if (n == null && (n = ""), t.startsWith("--"))
    vn.test(n) ? e.setProperty(t, n.replace(vn, ""), "important") : e.setProperty(t, n);
  else {
    const s = Xo(e, t);
    vn.test(n) ? e.setProperty(
      At(s),
      n.replace(vn, ""),
      "important"
    ) : e[s] = n;
  }
}
const yi = ["Webkit", "Moz", "ms"], us = {};
function Xo(e, t) {
  const n = us[t];
  if (n)
    return n;
  let s = Pe(t);
  if (s !== "filter" && s in e)
    return us[t] = s;
  s = Di(s);
  for (let i = 0; i < yi.length; i++) {
    const r = yi[i] + s;
    if (r in e)
      return us[t] = r;
  }
  return t;
}
function Qo(e, t, n, s) {
  return e.tagName === "TEXTAREA" && (t === "width" || t === "height") && Q(s) && n === s;
}
const vi = "http://www.w3.org/1999/xlink";
function _i(e, t, n, s, i, r = tl(t)) {
  s && t.startsWith("xlink:") ? n == null ? e.removeAttributeNS(vi, t.slice(6, t.length)) : e.setAttributeNS(vi, t, n) : n == null || r && !ji(n) ? e.removeAttribute(t) : e.setAttribute(
    t,
    r ? "" : ze(n) ? String(n) : n
  );
}
function bi(e, t, n, s, i) {
  if (t === "innerHTML" || t === "textContent") {
    n != null && (e[t] = t === "innerHTML" ? $r(n) : n);
    return;
  }
  const r = e.tagName;
  if (t === "value" && r !== "PROGRESS" && // custom elements may use _value internally
  !r.includes("-")) {
    const o = r === "OPTION" ? e.getAttribute("value") || "" : e.value, u = n == null ? (
      // #11647: value should be set as empty string for null and undefined,
      // but <input type="checkbox"> should be set as 'on'.
      e.type === "checkbox" ? "on" : ""
    ) : String(n);
    (o !== u || !("_value" in e)) && (e.value = u), n == null && e.removeAttribute(t), e._value = n;
    return;
  }
  let l = !1;
  if (n === "" || n == null) {
    const o = typeof e[t];
    o === "boolean" ? n = ji(n) : n == null && o === "string" ? (n = "", l = !0) : o === "number" && (n = 0, l = !0);
  }
  try {
    e[t] = n;
  } catch {
  }
  l && e.removeAttribute(i || t);
}
function _t(e, t, n, s) {
  e.addEventListener(t, n, s);
}
function ec(e, t, n, s) {
  e.removeEventListener(t, n, s);
}
const xi = /* @__PURE__ */ Symbol("_vei");
function tc(e, t, n, s, i = null) {
  const r = e[xi] || (e[xi] = {}), l = r[t];
  if (s && l)
    l.value = s;
  else {
    const [o, u] = ic(t);
    if (s) {
      const g = r[t] = oc(
        s,
        i
      );
      _t(e, o, g, u);
    } else l && (ec(e, o, l, u), r[t] = void 0);
  }
}
const nc = /(Once|Passive|Capture)$/, sc = /^on:?(?:Once|Passive|Capture)$/;
function ic(e) {
  let t, n;
  for (; (n = e.match(nc)) && !sc.test(e); )
    t || (t = {}), e = e.slice(0, e.length - n[1].length), t[n[1].toLowerCase()] = !0;
  return [e[2] === ":" ? e.slice(3) : At(e.slice(2)), t];
}
let fs = 0;
const rc = /* @__PURE__ */ Promise.resolve(), lc = () => fs || (rc.then(() => fs = 0), fs = Date.now());
function oc(e, t) {
  const n = (s) => {
    if (!s._vts)
      s._vts = Date.now();
    else if (s._vts <= n.attached)
      return;
    const i = n.value;
    if (M(i)) {
      const r = s.stopImmediatePropagation;
      s.stopImmediatePropagation = () => {
        r.call(s), s._stopped = !0;
      };
      const l = i.slice(), o = [s];
      for (let u = 0; u < l.length && !s._stopped; u++) {
        const g = l[u];
        g && Ie(
          g,
          t,
          5,
          o
        );
      }
    } else
      Ie(
        i,
        t,
        5,
        [s]
      );
  };
  return n.value = e, n.attached = lc(), n;
}
const wi = (e) => e.charCodeAt(0) === 111 && e.charCodeAt(1) === 110 && // lowercase letter
e.charCodeAt(2) > 96 && e.charCodeAt(2) < 123, cc = (e, t, n, s, i, r) => {
  const l = i === "svg";
  t === "class" ? zo(e, s, l) : t === "style" ? Zo(e, n, s) : $n(t) ? Vn(t) || tc(e, t, n, s, r) : (t[0] === "." ? (t = t.slice(1), !0) : t[0] === "^" ? (t = t.slice(1), !1) : uc(e, t, s, l)) ? (bi(e, t, s), !e.tagName.includes("-") && (t === "value" || t === "checked" || t === "selected") && _i(e, t, s, l, r, t !== "value")) : /* #11081 force set props for possible async custom element */ e._isVueCE && // #12408 check if it's declared prop or it's async custom element
  (fc(e, t) || // @ts-expect-error _def is private
  e._def.__asyncLoader && (/[A-Z]/.test(t) || !Q(s))) ? bi(e, Pe(t), s, r, t) : (t === "true-value" ? e._trueValue = s : t === "false-value" && (e._falseValue = s), _i(e, t, s, l));
};
function uc(e, t, n, s) {
  if (s)
    return !!(t === "innerHTML" || t === "textContent" || t in e && wi(t) && F(n));
  if (t === "spellcheck" || t === "draggable" || t === "translate" || t === "autocorrect" || t === "sandbox" && e.tagName === "IFRAME" || t === "form" || t === "list" && e.tagName === "INPUT" || t === "type" && e.tagName === "TEXTAREA")
    return !1;
  if (t === "width" || t === "height") {
    const i = e.tagName;
    if (i === "IMG" || i === "VIDEO" || i === "CANVAS" || i === "SOURCE")
      return !1;
  }
  return wi(t) && Q(n) ? !1 : t in e;
}
function fc(e, t) {
  const n = (
    // @ts-expect-error _def is private
    e._def.props
  );
  if (!n)
    return !1;
  const s = Pe(t);
  return Array.isArray(n) ? n.some((i) => Pe(i) === s) : Object.keys(n).some((i) => Pe(i) === s);
}
const Fn = (e) => {
  const t = e.props["onUpdate:modelValue"] || !1;
  return M(t) ? (n) => bn(t, n) : t;
};
function ac(e) {
  e.target.composing = !0;
}
function Si(e) {
  const t = e.target;
  t.composing && (t.composing = !1, t.dispatchEvent(new Event("input")));
}
const wt = /* @__PURE__ */ Symbol("_assign"), _n = /* @__PURE__ */ Symbol("_initialValue");
function as(e, t, n) {
  return t && (e = e.trim()), n && (e = Hn(e)), e;
}
const Kt = {
  created(e, { modifiers: { lazy: t, trim: n, number: s } }, i) {
    e.parentNode && (e.type === "text" ? e[_n] = e.defaultValue.replace(/[\r\n]/g, "") : e.type === "textarea" && (e[_n] = e.defaultValue.replace(/\r\n?/g, `
`))), e[wt] = Fn(i);
    const r = s || i.props && i.props.type === "number";
    _t(e, t ? "change" : "input", (l) => {
      l.target.composing || e[wt](as(e.value, n, r));
    }), (n || r) && _t(e, "change", () => {
      e.value = as(e.value, n, r);
    }), t || (_t(e, "compositionstart", ac), _t(e, "compositionend", Si), _t(e, "change", Si));
  },
  // set value on mounted so it's after min/max for type="range"
  mounted(e, { value: t, modifiers: { trim: n, number: s } }) {
    const i = t ?? "", r = e[_n];
    delete e[_n], r !== void 0 && (e.type === "text" || e.type === "textarea") && e.value !== r ? e[wt](as(e.value, n, s)) : e.value = i;
  },
  beforeUpdate(e, { value: t, oldValue: n, modifiers: { lazy: s, trim: i, number: r } }, l) {
    if (e[wt] = Fn(l), e.composing) return;
    const o = (r || e.type === "number") && !/^0\d/.test(e.value) ? Hn(e.value) : e.value, u = t ?? "";
    if (o === u)
      return;
    const g = e.getRootNode();
    (g instanceof Document || g instanceof ShadowRoot) && g.activeElement === e && e.type !== "range" && (s && t === n || i && e.value.trim() === u) || (e.value = u);
  }
}, Ci = {
  // <select multiple> value need to be deep traversed
  deep: !0,
  created(e, { value: t, modifiers: { number: n } }, s) {
    e._modelValue = t, _t(e, "change", () => {
      const i = Array.prototype.filter.call(e.options, (u) => u.selected).map(
        (u) => n ? Hn(Dn(u)) : Dn(u)
      ), r = e.multiple, l = r ? Tt(e._modelValue) ? new Set(i) : i : i[0], o = e._pendingValue = [
        r,
        r ? M(l) ? i.slice() : i : l
      ];
      try {
        e[wt](l);
      } finally {
        sr(() => {
          e._pendingValue === o && (e._pendingValue = void 0);
        });
      }
    }), e[wt] = Fn(s);
  },
  // set value in mounted & updated because <select> relies on its children
  // <option>s.
  mounted(e, { value: t }) {
    Ti(e, t);
  },
  beforeUpdate(e, { value: t }, n) {
    e._modelValue = t, e[wt] = Fn(n);
  },
  updated(e, { value: t }) {
    const n = e._pendingValue;
    e._pendingValue = void 0, (!n || n[0] !== e.multiple || !dc(t, n[1], n[0])) && Ti(e, t);
  }
};
function dc(e, t, n) {
  if (!n || M(e)) return ut(e, t);
  if (Tt(e)) {
    if (e.size !== t.length) return !1;
    for (const s of t)
      if (!e.has(s)) return !1;
    return !0;
  }
  return !1;
}
function Ti(e, t) {
  const n = e.multiple, s = M(t);
  if (!(n && !s && !Tt(t))) {
    for (let i = 0, r = e.options.length; i < r; i++) {
      const l = e.options[i], o = Dn(l);
      if (n)
        if (s) {
          const u = typeof o;
          u === "string" || u === "number" ? l.selected = t.some((g) => String(g) === String(o)) : l.selected = il(t, o) > -1;
        } else
          l.selected = t.has(o);
      else if (ut(Dn(l), t)) {
        e.selectedIndex !== i && (e.selectedIndex = i);
        return;
      }
    }
    !n && e.selectedIndex !== -1 && (e.selectedIndex = -1);
  }
}
function Dn(e) {
  return "_value" in e ? e._value : e.value;
}
const pc = /* @__PURE__ */ oe({ patchProp: cc }, Wo);
let Ai;
function hc() {
  return Ai || (Ai = Co(pc));
}
const gc = ((...e) => {
  const t = hc().createApp(...e), { mount: n } = t;
  return t.mount = (s) => {
    const i = yc(s);
    if (!i) return;
    const r = t._component;
    !F(r) && !r.render && !r.template && (r.template = i.innerHTML), i.nodeType === 1 && (i.textContent = "");
    const l = n(i, !1, mc(i));
    return i instanceof Element && (i.removeAttribute("v-cloak"), i.setAttribute("data-v-app", "")), l;
  }, t;
});
function mc(e) {
  if (e instanceof SVGElement)
    return "svg";
  if (typeof MathMLElement == "function" && e instanceof MathMLElement)
    return "mathml";
}
function yc(e) {
  return Q(e) ? document.querySelector(e) : e;
}
const Nn = { submitted: "待受理", accepted: "已受理", processing: "处理中", resolved: "待学生确认", closed: "已办结", cancelled: "已撤销" }, Ei = () => ({ from: "", to: "", campus: "", department: "", category: "", source: "", state: "", include: "", exclude: "", match: "any" }), vc = "未记录", we = (e, t) => e[t] == null || e[t] === "" ? vc : String(e[t]), Vr = (e) => String(e || "").normalize("NFKC").toLowerCase().trim(), Oi = (e) => [...new Set(Vr(e).split(/[\s,，、;；]+/).filter(Boolean))], _c = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" });
function We(e) {
  if (!e) return "";
  const t = String(e);
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const n = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(t) ? t.replace(" ", "T") + "+08:00" : t, s = new Date(n);
  return Number.isNaN(+s) ? "" : _c.format(s);
}
function bc(e) {
  const t = /* @__PURE__ */ new Map();
  for (const n of e || []) {
    if (!n?.id) continue;
    const s = t.get(n.id);
    (!s || String(n.updatedAt || "") > String(s.updatedAt || "")) && t.set(n.id, n);
  }
  return [...t.values()];
}
function xc(e, t) {
  const n = Oi(t.include), s = Oi(t.exclude);
  return e.filter((i) => {
    if (["campus", "department", "category", "state", "source"].some((o) => t[o] && t[o] !== we(i, o))) return !1;
    const r = We(i.createdAt);
    if ((t.from || t.to) && (!r || t.from && r < t.from || t.to && r > t.to)) return !1;
    const l = Vr([i.id, i.description, i.location, i.category, ...Array.isArray(i.tags) ? i.tags : []].filter(Boolean).join(" "));
    return s.some((o) => l.includes(o)) ? !1 : n.length ? t.match === "all" ? n.every((o) => l.includes(o)) : n.some((o) => l.includes(o)) : !0;
  });
}
const wc = /* @__PURE__ */ new Set(["assign", "dispatch", "reassign", "派单", "转派"]);
function Hs(e) {
  return (Array.isArray(e.history) ? e.history : []).filter((n) => n && wc.has(n.action)).length || (e.assignedAt ? 1 : 0);
}
function Us(e) {
  const t = typeof e.rating == "object" && e.rating !== null ? e.rating.score : e.rating;
  return e.state === "closed" && Number.isInteger(t) && t >= 1 && t <= 5 ? t : null;
}
function Lr(e) {
  const t = e.map(Us).filter((s) => s !== null), n = e.filter((s) => s.state === "closed").length;
  return {
    total: e.length,
    closed: n,
    pending: e.filter((s) => ["submitted", "accepted", "processing", "resolved"].includes(s.state)).length,
    dispatches: e.reduce((s, i) => s + Hs(i), 0),
    rated: t.length,
    unrated: n - t.length,
    avg: t.length ? (t.reduce((s, i) => s + i, 0) / t.length).toFixed(1) : null
  };
}
const It = (e, t) => t ? (e / t * 100).toFixed(1).replace(/\.0$/, "") + "%" : "—";
function Qt(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const s of e) {
    const i = we(s, t);
    n.set(i, (n.get(i) || 0) + 1);
  }
  return [...n].map(([s, i]) => ({ key: s, n: i })).sort((s, i) => i.n - s.n || s.key.localeCompare(i.key, "zh-CN"));
}
const Hr = 864e5;
function Ur(e, t) {
  return new Date(Date.parse(e + "T12:00:00Z") + t * Hr).toISOString().slice(0, 10);
}
function Sn(e, t) {
  if (!e) return "";
  if (t === "month") return e.slice(0, 7);
  const n = (/* @__PURE__ */ new Date(e + "T12:00:00Z")).getUTCDay() || 7;
  return Ur(e, 1 - n);
}
function Kr(e, t, n = "", s = "") {
  const i = /* @__PURE__ */ new Map();
  for (const f of e) {
    const y = Sn(We(f.createdAt), t);
    y && i.set(y, (i.get(y) || 0) + 1);
  }
  const r = [...i.keys()].sort();
  let l = n ? Sn(n, t) : r[0], o = s ? Sn(s, t) : r.at(-1);
  if (!l || !o || o < l) return [];
  if ((t === "week" ? (Date.parse(o) - Date.parse(l)) / (7 * Hr) : (Number(o.slice(0, 4)) - Number(l.slice(0, 4))) * 12 + Number(o.slice(5)) - Number(l.slice(5))) > 125) return r.map((f) => ({ key: f, n: i.get(f) }));
  const g = [];
  for (let f = l; f <= o; )
    if (g.push({ key: f, n: i.get(f) || 0 }), t === "week") f = Ur(f, 7);
    else {
      const y = /* @__PURE__ */ new Date(f + "-01T12:00:00Z");
      y.setUTCMonth(y.getUTCMonth() + 1), f = y.toISOString().slice(0, 7);
    }
  return g;
}
const As = { campus: "校区", department: "承办部门", category: "事项类别", state: "办理状态", source: "提交来源" };
function Sc(e) {
  const t = [e.from || e.to ? `提出日期 ${e.from || "不限"} 至 ${e.to || "不限"}` : "提出日期不限"];
  for (const [n, s] of Object.entries(As)) e[n] && t.push(s + " " + (n === "state" && Nn[e[n]] || e[n]));
  return e.include.trim() && t.push((e.match === "all" ? "全部包含 " : "任一包含 ") + e.include.trim()), e.exclude.trim() && t.push("排除 " + e.exclude.trim()), t.join(" · ");
}
function Cc(e) {
  let t = String(e ?? "");
  return (/^[\s\u0000-\u001F\uFEFF]*[=+@-]/.test(t) || /^[\t\r\n]/.test(t)) && (t = "'" + t), '"' + t.replaceAll('"', '""') + '"';
}
function Tc(e) {
  return "\uFEFF" + [["工单号", "提出日期（北京时间）", "校区", "事项", "提交来源", "承办部门", "状态", "派单次数", "学生评分"], ...e.map((n) => [n.id, We(n.createdAt), n.campus, n.category, n.source, n.department, Nn[n.state] || n.state, Hs(n), Us(n) ?? ""])].map((n) => n.map(Cc).join(",")).join(`\r
`);
}
function Ac(e, t, n) {
  const s = Lr(e), i = Qt(e, "category"), r = Qt(e, "source"), l = e.filter((f) => We(f.createdAt)).map((f) => We(f.createdAt)).sort(), o = l.length ? l[0] + " 至 " + l.at(-1) : "无已知日期", u = [
    { title: "办理情况", lines: [["原始工单", "派单动作（次）", "办理中或待确认", "已办结", "已评价", "已办结未评价"], [s.total, s.dispatches, s.pending, s.closed, s.rated, s.unrated]] },
    { title: "事项分布", lines: [["事项", "工单数", "占筛选工单比例"], ...i.map((f) => [f.key, f.n, It(f.n, s.total)])] },
    { title: "提交来源", lines: [["来源", "工单数", "占筛选工单比例"], ...r.map((f) => [f.key, f.n, It(f.n, s.total)])] },
    { title: n === "month" ? "月度提出量" : "周度提出量（周一起）", lines: [["期间", "原始工单数"], ...Kr(e, n).map((f) => [f.key, f.n])] }
  ];
  return { title: "校园服务诉求分析简报", notes: [
    "筛选条件：" + t,
    "明细最早至最晚提出日期：" + o,
    s.total ? `本范围共 ${s.total} 张原始工单，当前办结率为 ${It(s.closed, s.total)}。已评价 ${s.rated} 张，已办结工单评价覆盖率为 ${It(s.rated, s.closed)}，有效评分均值为 ${s.avg ?? "—"}。` : "当前条件未匹配到工单。",
    "提出量按工单号去重，用北京时间的提出日期归组。派单按每次派单或转派事件计次；旧记录只有派单时间时计一次。办理状态取当前值。",
    "办结率＝已办结原单数÷筛选原单数。评分均值仅取已办结工单中有效的 1 至 5 星评价。空分母显示“—”。"
  ], tables: u };
}
const Pi = new TextEncoder(), Ec = (e) => String(e).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function Oc(e) {
  let t = 4294967295;
  for (const n of e) {
    t ^= n;
    for (let s = 0; s < 8; s++) t = t >>> 1 ^ (t & 1 ? 3988292384 : 0);
  }
  return (t ^ 4294967295) >>> 0;
}
function ds(e, t) {
  const n = new Uint8Array(e), s = new DataView(n.buffer);
  return t((i, r) => s.setUint16(i, r, !0), (i, r) => s.setUint32(i, r, !0)), n;
}
function Pc(e) {
  const t = [], n = [];
  let s = 0, i = 0;
  for (const [o, u] of Object.entries(e)) {
    const g = Pi.encode(o), f = Pi.encode(u), y = Oc(f), C = ds(30, (D, A) => {
      A(0, 67324752), D(4, 20), D(12, 33), A(14, y), A(18, f.length), A(22, f.length), D(26, g.length);
    }), T = ds(46, (D, A) => {
      A(0, 33639248), D(4, 20), D(6, 20), D(14, 33), A(16, y), A(20, f.length), A(24, f.length), D(28, g.length), A(42, s);
    });
    t.push(C, g, f), n.push(T, g), s += C.length + g.length + f.length, i += T.length + g.length;
  }
  const r = Object.keys(e).length, l = ds(22, (o, u) => {
    u(0, 101010256), o(8, r), o(10, r), u(12, i), u(16, s);
  });
  return new Blob([...t, ...n, l], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}
const ps = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
function Cn(e, t = "") {
  const n = t === "title" ? 36 : t === "heading" ? 26 : 21;
  return '<w:p><w:pPr><w:spacing w:after="' + (t ? 160 : 95) + '"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="微软雅黑"/>' + (t ? '<w:b/><w:color w:val="762D40"/>' : "") + '<w:sz w:val="' + n + '"/></w:rPr><w:t xml:space="preserve">' + Ec(e) + "</w:t></w:r></w:p>";
}
function Mc(e) {
  const t = e[0].length, n = Math.floor(8800 / t);
  return '<w:tbl><w:tblPr><w:tblW w:w="8800" w:type="dxa"/><w:tblBorders>' + ["top", "left", "bottom", "right", "insideH", "insideV"].map((i) => "<w:" + i + ' w:val="single" w:sz="4" w:color="DCCFCA"/>').join("") + "</w:tblBorders></w:tblPr><w:tblGrid>" + e[0].map(() => '<w:gridCol w:w="' + n + '"/>').join("") + "</w:tblGrid>" + e.map((i, r) => "<w:tr>" + (r === 0 ? "<w:trPr><w:tblHeader/></w:trPr>" : "") + i.map((l) => '<w:tc><w:tcPr><w:tcW w:w="' + n + '" w:type="dxa"/>' + (r === 0 ? '<w:shd w:fill="EFE2E0"/>' : "") + "</w:tcPr>" + Cn(l) + "</w:tc>").join("") + "</w:tr>").join("") + "</w:tbl>";
}
function Ic(e) {
  const t = Cn(e.title, "title") + e.notes.map((n) => Cn(n)).join("") + e.tables.map((n) => Cn(n.title, "heading") + Mc(n.lines)).join("");
  return Pc({
    "[Content_Types].xml": ps + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    "_rels/.rels": ps + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    "word/document.xml": ps + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + t + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1280" w:right="1440" w:bottom="1280" w:left="1440"/></w:sectPr></w:body></w:document>'
  });
}
const kc = (e, t) => {
  const n = e.__vccOpts || e;
  for (const [s, i] of t)
    n[s] = i;
  return n;
}, Rc = {
  class: "insights",
  "aria-labelledby": "insights-title"
}, Fc = { class: "ins-head" }, Dc = ["aria-expanded"], Nc = {
  key: 0,
  class: "rules"
}, jc = { class: "ins-filter" }, $c = { class: "filter-grid" }, Vc = ["onUpdate:modelValue"], Lc = ["value"], Hc = {
  key: 0,
  role: "alert",
  class: "alert"
}, Uc = { class: "topics" }, Kc = { key: 0 }, Bc = { class: "topic-grid" }, Wc = { class: "save-theme" }, qc = ["disabled"], zc = {
  key: 0,
  class: "tagline"
}, Jc = ["onClick", "title"], Gc = ["onClick", "aria-label"], Yc = {
  key: 1,
  role: "status"
}, Zc = { class: "stat-grid" }, Xc = ["aria-pressed", "onClick"], Qc = { class: "charts" }, eu = { class: "chart trend-chart" }, tu = { class: "ins-cap" }, nu = { class: "seg" }, su = ["aria-pressed"], iu = ["aria-pressed"], ru = { class: "dim" }, lu = { key: 0 }, ou = {
  key: 0,
  class: "bars"
}, cu = ["aria-label", "aria-pressed", "onClick"], uu = {
  key: 1,
  class: "empty"
}, fu = { class: "chart" }, au = {
  key: 0,
  class: "sources"
}, du = ["onClick", "aria-pressed"], pu = {
  key: 1,
  class: "empty"
}, hu = { class: "chart wide" }, gu = {
  key: 0,
  class: "table-scroll"
}, mu = { class: "heat" }, yu = { scope: "row" }, vu = ["aria-label", "aria-pressed", "onClick"], _u = {
  key: 1,
  class: "empty"
}, bu = {
  key: 2,
  class: "dim"
}, xu = { class: "ins-cap" }, wu = { id: "ins-details" }, Su = { class: "dim" }, Cu = { class: "exports" }, Tu = ["disabled"], Au = {
  key: 0,
  class: "brief"
}, Eu = { class: "table-scroll" }, Ou = {
  key: 1,
  class: "table-scroll"
}, Pu = { class: "records" }, Mu = ["onClick"], Iu = {
  key: 2,
  class: "empty"
}, ku = {
  key: 3,
  class: "pager"
}, Ru = ["disabled"], Fu = ["disabled"], Du = {
  __name: "Insights",
  props: { tickets: { type: Array, required: !0 }, campus: { type: String, default: "" }, scopeKey: { type: String, default: "" } },
  emits: ["open-ticket"],
  setup(e, { emit: t }) {
    const n = e, s = t, i = () => ["全部", "全部校区"].includes(n.campus) ? "" : n.campus || "", r = /* @__PURE__ */ Wn({ ...Ei(), campus: i() }), l = /* @__PURE__ */ ye("month"), o = /* @__PURE__ */ ye(null), u = /* @__PURE__ */ ye(1), g = /* @__PURE__ */ ye(!1), f = /* @__PURE__ */ ye(!1), y = /* @__PURE__ */ ye(null), C = /* @__PURE__ */ ye(""), T = /* @__PURE__ */ ye(""), D = "campus-insight-themes-v1" + (n.scopeKey ? ":" + n.scopeKey : "");
    let A = [];
    try {
      const p = JSON.parse(localStorage.getItem(D) || "[]");
      Array.isArray(p) && (A = p.filter((a) => typeof a?.name == "string" && typeof a.include == "string"));
    } catch {
    }
    const J = /* @__PURE__ */ ye(A), W = ee(() => bc(n.tickets)), j = ee(() => Object.fromEntries(Object.keys(As).map((p) => [p, [.../* @__PURE__ */ new Set([...W.value.map((a) => we(a, p)), ...r[p] ? [r[p]] : []])].sort((a, h) => a.localeCompare(h, "zh-CN"))]))), V = ee(() => r.from && r.to && r.from > r.to), E = ee(() => V.value ? [] : xc(W.value, r)), X = ee(() => Lr(E.value)), be = ee(() => Qt(E.value, "category")), he = ee(() => Qt(E.value, "campus").map((p) => p.key)), Ae = ee(() => Qt(E.value, "source")), it = ee(() => Kr(E.value, l.value, r.from, r.to)), Re = ee(() => E.value.filter((p) => !We(p.createdAt)).length), at = ee(() => Math.max(1, ...it.value.map((p) => p.n))), dt = ee(() => {
      const p = /* @__PURE__ */ new Map();
      for (const a of E.value) {
        const h = we(a, "category"), v = we(a, "campus");
        p.has(h) || p.set(h, /* @__PURE__ */ new Map());
        const w = p.get(h);
        w.set(v, (w.get(v) || 0) + 1);
      }
      return p;
    }), rt = (p, a) => dt.value.get(p)?.get(a) || 0, Et = ee(() => Math.max(1, ...[...dt.value.values()].flatMap((p) => [...p.values()]))), hn = (p) => p ? 1 + Math.min(3, Math.floor((p - 1) * 4 / Et.value)) : 0, ne = (p) => l.value === "week" ? p + " 周起" : p;
    function Z(p) {
      return p ? p.kind === "period" ? ne(p.key) : p.kind === "cell" ? p.campus + " · " + p.category : p.kind === "source" ? "来源 · " + p.key : { total: "全部原单", dispatch: "有派单动作的工单", pending: "办理中或待确认", closed: "已办结", rated: "已评价办结工单" }[p.key] || "" : "";
    }
    const U = ee(() => Z(o.value));
    function Ze(p, a) {
      return a ? a.kind === "period" ? Sn(We(p.createdAt), l.value) === a.key : a.kind === "cell" ? we(p, "campus") === a.campus && we(p, "category") === a.category : a.kind === "source" ? we(p, "source") === a.key : a.key === "dispatch" ? Hs(p) > 0 : a.key === "closed" ? p.state === "closed" : a.key === "pending" ? ["submitted", "accepted", "processing", "resolved"].includes(p.state) : a.key === "rated" ? Us(p) !== null : !0 : !0;
    }
    const Ee = ee(() => E.value.filter((p) => Ze(p, o.value)).sort((p, a) => String(We(a.createdAt)).localeCompare(We(p.createdAt)) || String(p.id).localeCompare(String(a.id)))), xe = ee(() => Math.max(1, Math.ceil(Ee.value.length / 12))), de = ee(() => Ee.value.slice((u.value - 1) * 12, u.value * 12)), jt = ee(() => Sc(r) + (U.value ? " · 图表选中 " + U.value : "")), pt = ee(() => Ac(Ee.value, jt.value, l.value)), Xn = ee(() => {
      const p = X.value;
      return [{ key: "total", label: "接收原单", n: p.total, unit: "张", note: "按工单号去重" }, { key: "dispatch", label: "派单动作", n: p.dispatches, unit: "次", note: "含再次派单" }, { key: "pending", label: "办理中或待确认", n: p.pending, unit: "张", note: "从提交至确认解决前" }, { key: "closed", label: "当前办结率", n: It(p.closed, p.total), unit: "", note: p.closed + " 张已办结 / " + p.total + " 张原单" }, { key: "rated", label: "学生评分均值", n: p.avg || "—", unit: p.avg ? " / 5" : "", note: p.rated + " 张已评 · " + p.unrated + " 张办结未评" }];
    });
    function Fe(p) {
      o.value = JSON.stringify(o.value) === JSON.stringify(p) ? null : p, u.value = 1, y.value?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    function Ot() {
      Object.assign(r, Ei()), o.value = null, T.value = "", C.value = "";
    }
    function $t(p) {
      try {
        return localStorage.setItem(D, JSON.stringify(p)), J.value = p, !0;
      } catch {
        return C.value = "当前浏览器暂时无法保存专题。", !1;
      }
    }
    function ht() {
      const p = T.value.trim();
      if (!p || !(r.include.trim() || r.exclude.trim())) return;
      const a = J.value.filter((h) => h.name !== p);
      $t([...a, { name: p, include: r.include, exclude: r.exclude, match: r.match }]) && (C.value = "已保存专题“" + p + "”。");
    }
    function Ws(p) {
      r.include = p.include, r.exclude = p.exclude || "", r.match = p.match === "all" ? "all" : "any", T.value = p.name, C.value = "已套用专题“" + p.name + "”。";
    }
    function c(p) {
      $t(J.value.filter((a) => a.name !== p.name)) && (C.value = "已移除专题“" + p.name + "”。");
    }
    function d(p, a) {
      const h = URL.createObjectURL(p), v = document.createElement("a");
      v.href = h, v.download = a, document.body.appendChild(v), v.click(), v.remove(), setTimeout(() => URL.revokeObjectURL(h), 9e3);
    }
    function m() {
      d(new Blob([Tc(Ee.value)], { type: "text/csv;charset=utf-8;" }), "校园服务_工单明细.csv");
    }
    function x() {
      d(Ic(pt.value), "校园服务_诉求分析简报.docx");
    }
    return xt(r, () => {
      o.value = null, u.value = 1;
    }), xt(l, () => {
      o.value?.kind === "period" && (o.value = null, u.value = 1);
    }), xt(() => n.campus, () => {
      r.campus = i();
    }), xt(xe, (p) => {
      u.value > p && (u.value = p);
    }), (p, a) => (I(), k("section", Rc, [
      _("header", Fc, [
        a[13] || (a[13] = _("div", null, [
          _("h1", { id: "insights-title" }, "诉求数据分析"),
          _("p", null, "按提交日期查原单，点击图表可核对构成这项数字的工单。")
        ], -1)),
        _("button", {
          onClick: a[0] || (a[0] = (h) => f.value = !f.value),
          "aria-expanded": f.value
        }, "统计口径", 8, Dc)
      ]),
      f.value ? (I(), k("div", Nc, [...a[14] || (a[14] = [
        _("strong", null, "取数说明", -1),
        _("p", null, "按北京时间和工单提出日期筛选。同一工单号计一张，办理状态取当前值。派单动作按已记录的派单、转派次数统计，旧工单只有派单时间时计一次。点击该指标可查看涉及的原单。", -1),
        _("p", null, "办结率以筛选原单为分母，学生评分取已办结工单的有效 1 至 5 星评分。未评价单单独列出，空分母以“—”表示。缺失的分类和来源单列为“未记录”。", -1)
      ])])) : $e("", !0),
      _("section", jc, [
        _("div", { class: "ins-cap" }, [
          a[15] || (a[15] = _("h2", null, "分析范围", -1)),
          _("button", {
            type: "button",
            class: "minor",
            onClick: Ot
          }, "清空筛选")
        ]),
        _("div", $c, [
          _("label", null, [
            a[16] || (a[16] = me("提出日期从", -1)),
            gt(_("input", {
              "onUpdate:modelValue": a[1] || (a[1] = (h) => r.from = h),
              type: "date"
            }, null, 512), [
              [Kt, r.from]
            ])
          ]),
          _("label", null, [
            a[17] || (a[17] = me("提出日期至", -1)),
            gt(_("input", {
              "onUpdate:modelValue": a[2] || (a[2] = (h) => r.to = h),
              type: "date"
            }, null, 512), [
              [Kt, r.to]
            ])
          ]),
          (I(!0), k(Y, null, ce(Le(As), (h, v) => (I(), k("label", { key: v }, [
            me(N(h), 1),
            gt(_("select", {
              "onUpdate:modelValue": (w) => r[v] = w
            }, [
              a[18] || (a[18] = _("option", { value: "" }, "全部", -1)),
              (I(!0), k(Y, null, ce(j.value[v], (w) => (I(), k("option", {
                key: w,
                value: w
              }, N(v === "state" && Le(Nn)[w] || w), 9, Lc))), 128))
            ], 8, Vc), [
              [Ci, r[v]]
            ])
          ]))), 128))
        ]),
        V.value ? (I(), k("p", Hc, "结束日期须等于或晚于开始日期。")) : $e("", !0),
        _("details", Uc, [
          _("summary", null, [
            a[19] || (a[19] = me("自定义关键词专题", -1)),
            r.include || r.exclude ? (I(), k("span", Kc, " · " + N(r.include || "排除 " + r.exclude), 1)) : $e("", !0)
          ]),
          _("div", Bc, [
            _("label", null, [
              a[20] || (a[20] = me("包含词", -1)),
              gt(_("input", {
                "onUpdate:modelValue": a[3] || (a[3] = (h) => r.include = h),
                placeholder: "如：照明 灯管",
                maxlength: "160"
              }, null, 512), [
                [Kt, r.include]
              ])
            ]),
            _("label", null, [
              a[22] || (a[22] = me("匹配方式", -1)),
              gt(_("select", {
                "onUpdate:modelValue": a[4] || (a[4] = (h) => r.match = h)
              }, [...a[21] || (a[21] = [
                _("option", { value: "any" }, "满足任一词", -1),
                _("option", { value: "all" }, "同时满足所有词", -1)
              ])], 512), [
                [Ci, r.match]
              ])
            ]),
            _("label", null, [
              a[23] || (a[23] = me("排除词", -1)),
              gt(_("input", {
                "onUpdate:modelValue": a[5] || (a[5] = (h) => r.exclude = h),
                placeholder: "如：投影灯",
                maxlength: "160"
              }, null, 512), [
                [Kt, r.exclude]
              ])
            ])
          ]),
          a[25] || (a[25] = _("p", { class: "dim" }, "在工单号、描述、地点、事项和标签中检索。多个词用空格或逗号分隔，命中排除词的工单会被移出。", -1)),
          _("div", Wc, [
            _("label", null, [
              a[24] || (a[24] = me("专题名称", -1)),
              gt(_("input", {
                "onUpdate:modelValue": a[6] || (a[6] = (h) => T.value = h),
                placeholder: "如：公共照明",
                maxlength: "32"
              }, null, 512), [
                [Kt, T.value]
              ])
            ]),
            _("button", {
              onClick: ht,
              disabled: !T.value.trim() || !(r.include.trim() || r.exclude.trim())
            }, "保存专题", 8, qc)
          ]),
          J.value.length ? (I(), k("div", zc, [
            (I(!0), k(Y, null, ce(J.value, (h) => (I(), k("span", {
              key: h.name
            }, [
              _("button", {
                onClick: (v) => Ws(h),
                title: "套用专题 " + h.name
              }, N(h.name), 9, Jc),
              _("button", {
                onClick: (v) => c(h),
                "aria-label": "移除专题 " + h.name
              }, "×", 8, Gc)
            ]))), 128))
          ])) : $e("", !0),
          C.value ? (I(), k("p", Yc, N(C.value), 1)) : $e("", !0)
        ])
      ]),
      _("div", Zc, [
        (I(!0), k(Y, null, ce(Xn.value, (h) => (I(), k("button", {
          key: h.key,
          class: "stat",
          "aria-pressed": o.value?.kind === "metric" && o.value?.key === h.key,
          onClick: (v) => Fe({ kind: "metric", key: h.key })
        }, [
          _("span", null, N(h.label), 1),
          _("b", null, [
            me(N(h.n), 1),
            _("small", null, N(h.unit), 1)
          ]),
          _("em", null, N(h.note), 1)
        ], 8, Xc))), 128))
      ]),
      _("div", Qc, [
        _("section", eu, [
          _("div", tu, [
            a[26] || (a[26] = _("h2", null, "诉求提出趋势", -1)),
            _("div", nu, [
              _("button", {
                "aria-pressed": l.value === "month",
                onClick: a[7] || (a[7] = (h) => l.value = "month")
              }, "按月", 8, su),
              _("button", {
                "aria-pressed": l.value === "week",
                onClick: a[8] || (a[8] = (h) => l.value = "week")
              }, "按周", 8, iu)
            ])
          ]),
          _("p", ru, [
            me(N(l.value === "week" ? "每周一至周日" : "每个自然月") + "的原单数（张）", 1),
            Re.value ? (I(), k("span", lu, " · " + N(Re.value) + " 张缺少提出日期", 1)) : $e("", !0)
          ]),
          it.value.length ? (I(), k("div", ou, [
            (I(!0), k(Y, null, ce(it.value, (h) => (I(), k("button", {
              key: h.key,
              class: "bar",
              "aria-label": ne(h.key) + "，" + h.n + "张，查看明细",
              "aria-pressed": o.value?.kind === "period" && o.value.key === h.key,
              onClick: (v) => Fe({ kind: "period", key: h.key })
            }, [
              _("b", null, N(h.n), 1),
              _("i", {
                style: tn({ height: h.n ? Math.max(4, h.n / at.value * 86) + "px" : "2px" })
              }, null, 4),
              _("span", null, N(h.key), 1)
            ], 8, cu))), 128))
          ])) : (I(), k("p", uu, "当前范围没有带提出日期的工单。"))
        ]),
        _("section", fu, [
          a[27] || (a[27] = _("div", { class: "ins-cap" }, [
            _("h2", null, "提交来源"),
            _("small", null, "占筛选原单")
          ], -1)),
          Ae.value.length ? (I(), k("div", au, [
            (I(!0), k(Y, null, ce(Ae.value, (h) => (I(), k("button", {
              key: h.key,
              onClick: (v) => Fe({ kind: "source", key: h.key }),
              "aria-pressed": o.value?.kind === "source" && o.value.key === h.key
            }, [
              _("span", null, N(h.key), 1),
              _("b", null, N(h.n) + " 张 · " + N(Le(It)(h.n, X.value.total)), 1),
              _("i", null, [
                _("em", {
                  style: tn({ width: h.n / X.value.total * 100 + "%" })
                }, null, 4)
              ])
            ], 8, du))), 128))
          ])) : (I(), k("p", pu, "暂无来源统计。"))
        ]),
        _("section", hu, [
          a[29] || (a[29] = _("div", { class: "ins-cap" }, [
            _("h2", null, "校区与事项分布"),
            _("small", null, "格内数字为原单张数")
          ], -1)),
          be.value.length ? (I(), k("div", gu, [
            _("table", mu, [
              _("thead", null, [
                _("tr", null, [
                  a[28] || (a[28] = _("th", { scope: "col" }, "事项 / 校区", -1)),
                  (I(!0), k(Y, null, ce(he.value, (h) => (I(), k("th", {
                    key: h,
                    scope: "col"
                  }, N(h), 1))), 128))
                ])
              ]),
              _("tbody", null, [
                (I(!0), k(Y, null, ce(be.value, (h) => (I(), k("tr", {
                  key: h.key
                }, [
                  _("th", yu, N(h.key), 1),
                  (I(!0), k(Y, null, ce(he.value, (v) => (I(), k("td", { key: v }, [
                    _("button", {
                      class: Kn("h" + hn(rt(h.key, v))),
                      "aria-label": v + " " + h.key + " " + rt(h.key, v) + " 张",
                      "aria-pressed": o.value?.kind === "cell" && o.value.campus === v && o.value.category === h.key,
                      onClick: (w) => Fe({ kind: "cell", category: h.key, campus: v })
                    }, N(rt(h.key, v)), 11, vu)
                  ]))), 128))
                ]))), 128))
              ])
            ])
          ])) : (I(), k("p", _u, "没有匹配工单。可清空筛选或调整专题词。")),
          be.value.length ? (I(), k("p", bu, "颜色随工单数加深，当前最高为 " + N(Et.value) + " 张。点击格子可查看工单。", 1)) : $e("", !0)
        ])
      ]),
      _("section", {
        ref_key: "recordsNode",
        ref: y,
        class: "chart ins-detail",
        "aria-labelledby": "ins-details"
      }, [
        _("div", xu, [
          _("div", null, [
            _("h2", wu, [
              a[30] || (a[30] = me("工单明细 ", -1)),
              _("small", null, N(Ee.value.length) + " 张", 1)
            ]),
            _("p", Su, N(jt.value), 1)
          ]),
          o.value ? (I(), k("button", {
            key: 0,
            class: "minor",
            onClick: a[9] || (a[9] = (h) => {
              o.value = null, u.value = 1;
            })
          }, "取消图表选择")) : $e("", !0)
        ]),
        _("div", Cu, [
          _("button", {
            onClick: m,
            disabled: !Ee.value.length
          }, "导出明细 CSV", 8, Tu),
          _("button", {
            onClick: a[10] || (a[10] = (h) => g.value = !g.value)
          }, N(g.value ? "收起简报" : "预览简报"), 1),
          _("button", { onClick: x }, "下载 Word 简报")
        ]),
        g.value ? (I(), k("article", Au, [
          _("h3", null, N(pt.value.title), 1),
          (I(!0), k(Y, null, ce(pt.value.notes, (h) => (I(), k("p", { key: h }, N(h), 1))), 128)),
          (I(!0), k(Y, null, ce(pt.value.tables, (h) => (I(), k("div", {
            key: h.title
          }, [
            _("h4", null, N(h.title), 1),
            _("div", Eu, [
              _("table", null, [
                _("thead", null, [
                  _("tr", null, [
                    (I(!0), k(Y, null, ce(h.lines[0], (v) => (I(), k("th", { key: v }, N(v), 1))), 128))
                  ])
                ]),
                _("tbody", null, [
                  (I(!0), k(Y, null, ce(h.lines.slice(1), (v, w) => (I(), k("tr", { key: w }, [
                    (I(!0), k(Y, null, ce(v, (b, O) => (I(), k("td", { key: O }, N(b), 1))), 128))
                  ]))), 128))
                ])
              ])
            ])
          ]))), 128))
        ])) : $e("", !0),
        de.value.length ? (I(), k("div", Ou, [
          _("table", Pu, [
            a[31] || (a[31] = _("thead", null, [
              _("tr", null, [
                _("th", null, "工单号 / 事项"),
                _("th", null, "提出日期"),
                _("th", null, "校区 / 地点"),
                _("th", null, "承办部门"),
                _("th", null, "办理状态")
              ])
            ], -1)),
            _("tbody", null, [
              (I(!0), k(Y, null, ce(de.value, (h) => (I(), k("tr", {
                key: h.id
              }, [
                _("td", null, [
                  _("button", {
                    class: "ticket-key",
                    onClick: (v) => s("open-ticket", h.id)
                  }, N(h.id), 9, Mu),
                  _("small", null, N(Le(we)(h, "category")), 1)
                ]),
                _("td", null, N(Le(We)(h.createdAt) || "未记录"), 1),
                _("td", null, [
                  me(N(Le(we)(h, "campus")), 1),
                  _("small", null, N(h.location || "未记录"), 1)
                ]),
                _("td", null, N(Le(we)(h, "department")), 1),
                _("td", null, N(Le(Nn)[h.state] || Le(we)(h, "state")), 1)
              ]))), 128))
            ])
          ])
        ])) : (I(), k("p", Iu, "当前选择没有工单。")),
        xe.value > 1 ? (I(), k("div", ku, [
          _("button", {
            disabled: u.value === 1,
            onClick: a[11] || (a[11] = (h) => u.value--)
          }, "上一页", 8, Ru),
          _("span", null, N(u.value) + " / " + N(xe.value), 1),
          _("button", {
            disabled: u.value === xe.value,
            onClick: a[12] || (a[12] = (h) => u.value++)
          }, "下一页", 8, Fu)
        ])) : $e("", !0)
      ], 512)
    ]));
  }
}, Nu = /* @__PURE__ */ kc(Du, [["__scopeId", "data-v-e5fe54cc"]]), Br = document.getElementById("insights-app"), en = window.campusInsightsBridge, Ks = /* @__PURE__ */ ye([]), fn = /* @__PURE__ */ ye(""), Ft = /* @__PURE__ */ ye(!1), Bs = /* @__PURE__ */ ye(!1);
let qt = null, Dt = null, jn = !1, kt = 0;
async function Mi() {
  const e = ++kt, t = en.accountId();
  if (!(!t || !jn)) {
    Ft.value = !0, fn.value = "";
    try {
      const n = await en.rows();
      if (e !== kt || !jn || en.accountId() !== t) return;
      Ks.value = n, Bs.value = !0;
    } catch (n) {
      e === kt && (fn.value = n.message || "读取失败，请重试。");
    } finally {
      e === kt && (Ft.value = !1);
    }
  }
}
function ju() {
  kt++, Dt && Dt.unmount(), Dt = null, qt = null, Ks.value = [], Bs.value = !1, fn.value = "", Ft.value = !1;
}
function Wr(e) {
  const t = en.accountId();
  if (qt && qt !== t && ju(), jn = e === "insights" && !!t, !jn) {
    kt++, Ft.value = !1;
    return;
  }
  Dt || (qt = t, Dt = gc({
    setup() {
      return () => [
        Ut("div", { class: "ins-native-toolbar" }, [Ut("small", "统计范围为当前账号所属部门"), Ut("button", { onClick: Mi, disabled: Ft.value }, Ft.value ? "正在读取…" : "刷新数据")]),
        fn.value ? Ut("p", { role: "alert" }, fn.value) : null,
        Bs.value ? Ut(Nu, { tickets: Ks.value, scopeKey: qt, onOpenTicket: (n) => en.open(n) }) : null
      ];
    }
  }), Dt.mount(Br)), Mi();
}
window.addEventListener("campus:staff-tab", (e) => Wr(e.detail));
Br.hidden || Wr("insights");
