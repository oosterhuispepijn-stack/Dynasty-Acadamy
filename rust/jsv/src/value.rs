//! A JS value with JS sharing: strings, arrays and objects sit behind `Arc`, so cloning one (or
//! spreading an object) costs what it costs in JS, and changes copy on write (ADR-019).

use indexmap::IndexMap;
use rustc_hash::FxBuildHasher;
use std::fmt;
use std::ops::{Index, IndexMut};
use std::sync::Arc;

/// An object key. Keys written in the source (`"skill"`) are static and never allocate; keys
/// made at run time (player ids) are shared strings.
#[derive(Clone)]
pub struct Key(KeyText);

#[derive(Clone)]
enum KeyText {
    Static(&'static str),
    Shared(Arc<str>),
}

impl std::ops::Deref for Key {
    type Target = str;
    fn deref(&self) -> &str {
        match &self.0 {
            KeyText::Static(s) => s,
            KeyText::Shared(s) => s,
        }
    }
}
impl std::borrow::Borrow<str> for Key {
    fn borrow(&self) -> &str {
        self
    }
}
impl PartialEq for Key {
    fn eq(&self, other: &Self) -> bool {
        **self == **other
    }
}
impl Eq for Key {}
impl std::hash::Hash for Key {
    fn hash<H: std::hash::Hasher>(&self, state: &mut H) {
        (**self).hash(state);
    }
}
impl From<&'static str> for Key {
    fn from(s: &'static str) -> Self {
        Key(KeyText::Static(s))
    }
}
impl From<String> for Key {
    fn from(s: String) -> Self {
        Key(KeyText::Shared(s.into()))
    }
}
impl From<&String> for Key {
    fn from(s: &String) -> Self {
        Key(KeyText::Shared(s.as_str().into()))
    }
}
impl From<Arc<str>> for Key {
    fn from(s: Arc<str>) -> Self {
        Key(KeyText::Shared(s))
    }
}
impl From<&Key> for Key {
    fn from(k: &Key) -> Self {
        k.clone()
    }
}

/// A JS value. `Undefined` is a real value; numbers are `f64` as in JS.
#[derive(Clone, Default)]
pub enum Value {
    #[default]
    Null,
    Undefined,
    Bool(bool),
    Number(f64),
    String(Key),
    Array(Arc<Vec<Value>>),
    Object(Arc<Map>),
}

/// A JS object: keys in insertion order (callers apply JS's integer-key order with `put`).
#[derive(Clone, Default, PartialEq)]
pub struct Map(IndexMap<Key, Value, FxBuildHasher>);

static NULL: Value = Value::Null;

impl Map {
    /// An empty object.
    pub fn new() -> Self {
        Self::default()
    }
    /// An empty object with room for `n` keys.
    pub fn with_capacity(n: usize) -> Self {
        Self(IndexMap::with_capacity_and_hasher(n, FxBuildHasher))
    }
    /// `obj[key] = value`; an existing key keeps its place.
    pub fn insert(&mut self, key: impl Into<Key>, value: Value) -> Option<Value> {
        self.0.insert(key.into(), value)
    }
    /// Inserts at a position (or moves an existing key there).
    pub fn shift_insert(
        &mut self,
        index: usize,
        key: impl Into<Key>,
        value: Value,
    ) -> Option<Value> {
        self.0.shift_insert(index, key.into(), value)
    }
    /// `obj[key]`.
    pub fn get(&self, key: &str) -> Option<&Value> {
        self.0.get(key)
    }
    /// `obj[key]`, writable.
    pub fn get_mut(&mut self, key: &str) -> Option<&mut Value> {
        self.0.get_mut(key)
    }
    /// `key in obj`.
    pub fn contains_key(&self, key: &str) -> bool {
        self.0.contains_key(key)
    }
    /// `delete obj[key]`, keeping the order of the rest.
    pub fn remove(&mut self, key: &str) -> Option<Value> {
        self.0.shift_remove(key)
    }
    /// The position of a key.
    pub fn get_index_of(&self, key: &str) -> Option<usize> {
        self.0.get_index_of(key)
    }
    /// The number of keys.
    pub fn len(&self) -> usize {
        self.0.len()
    }
    /// No keys.
    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }
    /// `Object.keys(obj)`.
    pub fn keys(&self) -> impl Iterator<Item = &str> {
        self.0.keys().map(|k| &**k)
    }
    /// `Object.values(obj)`.
    pub fn values(&self) -> impl Iterator<Item = &Value> {
        self.0.values()
    }
    /// `Object.values(obj)`, writable.
    pub fn values_mut(&mut self) -> impl Iterator<Item = &mut Value> {
        self.0.values_mut()
    }
    /// `Object.entries(obj)`.
    pub fn iter(&self) -> impl Iterator<Item = (&str, &Value)> {
        self.0.iter().map(|(k, v)| (&**k, v))
    }
    /// `Object.assign(obj, other)` / `{ ...obj, ...other }`.
    pub fn extend(&mut self, other: Map) {
        self.0.extend(other.0);
    }
}

impl<K: Into<Key>> FromIterator<(K, Value)> for Map {
    fn from_iter<I: IntoIterator<Item = (K, Value)>>(iter: I) -> Self {
        Self(iter.into_iter().map(|(k, v)| (k.into(), v)).collect())
    }
}

impl IntoIterator for Map {
    type Item = (Key, Value);
    type IntoIter = indexmap::map::IntoIter<Key, Value>;
    fn into_iter(self) -> Self::IntoIter {
        self.0.into_iter()
    }
}

impl Value {
    /// A string value written in the source: no allocation.
    pub fn from_static(s: &'static str) -> Self {
        Value::String(Key::from(s))
    }
    /// A string value.
    pub fn str(s: &str) -> Self {
        Value::String(Key::from(s.to_string()))
    }
    /// The text of a string.
    pub fn as_str(&self) -> Option<&str> {
        match self {
            Value::String(s) => Some(&**s),
            _ => None,
        }
    }
    /// The number of a number.
    pub fn as_f64(&self) -> Option<f64> {
        match self {
            Value::Number(n) => Some(*n),
            _ => None,
        }
    }
    /// The boolean of a boolean.
    pub fn as_bool(&self) -> Option<bool> {
        match self {
            Value::Bool(b) => Some(*b),
            _ => None,
        }
    }
    /// The elements of an array.
    pub fn as_array(&self) -> Option<&Vec<Value>> {
        match self {
            Value::Array(a) => Some(a),
            _ => None,
        }
    }
    /// The elements of an array, writable (copied first if shared).
    pub fn as_array_mut(&mut self) -> Option<&mut Vec<Value>> {
        match self {
            Value::Array(a) => Some(Arc::make_mut(a)),
            _ => None,
        }
    }
    /// The keys and values of an object.
    pub fn as_object(&self) -> Option<&Map> {
        match self {
            Value::Object(o) => Some(o),
            _ => None,
        }
    }
    /// The keys and values of an object, writable (copied first if shared).
    pub fn as_object_mut(&mut self) -> Option<&mut Map> {
        match self {
            Value::Object(o) => Some(Arc::make_mut(o)),
            _ => None,
        }
    }
    /// `obj[key]` on an object.
    pub fn get(&self, key: &str) -> Option<&Value> {
        self.as_object()?.get(key)
    }
    /// `obj[key]` on an object, writable.
    pub fn get_mut(&mut self, key: &str) -> Option<&mut Value> {
        self.as_object_mut()?.get_mut(key)
    }
    pub fn is_null(&self) -> bool {
        matches!(self, Value::Null)
    }
    pub fn is_boolean(&self) -> bool {
        matches!(self, Value::Bool(_))
    }
    pub fn is_number(&self) -> bool {
        matches!(self, Value::Number(_))
    }
    pub fn is_string(&self) -> bool {
        matches!(self, Value::String(_))
    }
    pub fn is_array(&self) -> bool {
        matches!(self, Value::Array(_))
    }
    pub fn is_object(&self) -> bool {
        matches!(self, Value::Object(_))
    }
}

impl From<Map> for Value {
    fn from(m: Map) -> Self {
        Value::Object(Arc::new(m))
    }
}
impl From<Vec<Value>> for Value {
    fn from(v: Vec<Value>) -> Self {
        Value::Array(Arc::new(v))
    }
}
impl From<f64> for Value {
    fn from(n: f64) -> Self {
        Value::Number(n)
    }
}
impl From<bool> for Value {
    fn from(b: bool) -> Self {
        Value::Bool(b)
    }
}
impl From<&str> for Value {
    fn from(s: &str) -> Self {
        Value::String(Key::from(s.to_string()))
    }
}
impl From<String> for Value {
    fn from(s: String) -> Self {
        Value::String(Key::from(s.to_string()))
    }
}

impl PartialEq for Value {
    fn eq(&self, other: &Self) -> bool {
        match (self, other) {
            (Value::Null, Value::Null) | (Value::Undefined, Value::Undefined) => true,
            (Value::Bool(a), Value::Bool(b)) => a == b,
            (Value::Number(a), Value::Number(b)) => a == b,
            (Value::String(a), Value::String(b)) => a == b,
            (Value::Array(a), Value::Array(b)) => Arc::ptr_eq(a, b) || a == b,
            (Value::Object(a), Value::Object(b)) => Arc::ptr_eq(a, b) || a == b,
            _ => false,
        }
    }
}
impl PartialEq<str> for Value {
    fn eq(&self, other: &str) -> bool {
        self.as_str() == Some(other)
    }
}
impl PartialEq<&str> for Value {
    fn eq(&self, other: &&str) -> bool {
        self.as_str() == Some(*other)
    }
}
impl PartialEq<bool> for Value {
    fn eq(&self, other: &bool) -> bool {
        self.as_bool() == Some(*other)
    }
}

impl Index<&str> for Value {
    type Output = Value;
    /// `obj[key]`, `null` when missing (as serde_json indexes).
    fn index(&self, key: &str) -> &Value {
        self.get(key).unwrap_or(&NULL)
    }
}
impl Index<usize> for Value {
    type Output = Value;
    fn index(&self, i: usize) -> &Value {
        self.as_array().and_then(|a| a.get(i)).unwrap_or(&NULL)
    }
}
impl IndexMut<&str> for Value {
    /// `obj[key]` for writing: inserts `null` when missing; `null` becomes an object.
    fn index_mut(&mut self, key: &str) -> &mut Value {
        if self.is_null() {
            *self = Value::from(Map::new());
        }
        match self.as_object_mut() {
            Some(map) => {
                if !map.contains_key(key) {
                    map.insert(key.to_string(), Value::Null);
                }
                map.0
                    .get_mut(key)
                    .unwrap_or_else(|| unreachable!("inserted above"))
            }
            None => panic!("cannot index into a non-object with {key:?}"),
        }
    }
}
impl IndexMut<usize> for Value {
    fn index_mut(&mut self, i: usize) -> &mut Value {
        match self.as_array_mut() {
            Some(list) => &mut list[i],
            None => panic!("cannot index into a non-array with {i}"),
        }
    }
}

impl fmt::Debug for Value {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&serde_json::to_string(self).unwrap_or_default())
    }
}
impl fmt::Display for Value {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        fmt::Debug::fmt(self, f)
    }
}

/// What `json!` accepts as a value: anything that reads as a JS value, taken by reference as
/// serde_json's macro does (so `json!(x)` never moves `x`).
pub trait ToJs {
    fn to_js(&self) -> Value;
}
impl ToJs for Value {
    fn to_js(&self) -> Value {
        self.clone()
    }
}
impl<T: ToJs + ?Sized> ToJs for &T {
    fn to_js(&self) -> Value {
        (**self).to_js()
    }
}
impl<T: ToJs + ?Sized> ToJs for Box<T> {
    fn to_js(&self) -> Value {
        (**self).to_js()
    }
}
impl<T: ToJs> ToJs for std::sync::LazyLock<T> {
    fn to_js(&self) -> Value {
        (**self).to_js()
    }
}
impl ToJs for Map {
    fn to_js(&self) -> Value {
        Value::from(self.clone())
    }
}
impl ToJs for str {
    fn to_js(&self) -> Value {
        Value::from(self)
    }
}
impl ToJs for String {
    fn to_js(&self) -> Value {
        Value::from(self.as_str())
    }
}
impl ToJs for Arc<str> {
    fn to_js(&self) -> Value {
        Value::String(Key::from(self.clone()))
    }
}
impl ToJs for bool {
    fn to_js(&self) -> Value {
        Value::Bool(*self)
    }
}
macro_rules! numbers {
    ($($t:ty),*) => { $(impl ToJs for $t { fn to_js(&self) -> Value { Value::Number(*self as f64) } })* };
}
numbers!(f64, f32, i8, i16, i32, i64, u8, u16, u32, u64, usize, isize);
impl<T: ToJs> ToJs for [T] {
    fn to_js(&self) -> Value {
        Value::from(self.iter().map(ToJs::to_js).collect::<Vec<_>>())
    }
}
impl<T: ToJs, const N: usize> ToJs for [T; N] {
    fn to_js(&self) -> Value {
        self.as_slice().to_js()
    }
}
impl<T: ToJs> ToJs for Vec<T> {
    fn to_js(&self) -> Value {
        self.as_slice().to_js()
    }
}
impl<T: ToJs> ToJs for Option<T> {
    fn to_js(&self) -> Value {
        self.as_ref().map_or(Value::Null, ToJs::to_js)
    }
}
impl ToJs for serde_json::Value {
    fn to_js(&self) -> Value {
        Value::from(self.clone())
    }
}

/// A literal in `json!`: string literals stay static.
pub trait Lit {
    fn lit(self) -> Value;
}
impl Lit for &'static str {
    fn lit(self) -> Value {
        Value::from_static(self)
    }
}
impl Lit for bool {
    fn lit(self) -> Value {
        Value::Bool(self)
    }
}
macro_rules! lit_numbers {
    ($($t:ty),*) => { $(impl Lit for $t { fn lit(self) -> Value { Value::Number(self as f64) } })* };
}
lit_numbers!(f64, i32, i64, u32, u64, usize);

/// Builds a [`Value`] with serde_json's `json!` syntax.
#[macro_export]
macro_rules! json {
    ($($json:tt)+) => { $crate::json_internal!($($json)+) };
}

#[macro_export]
#[doc(hidden)]
macro_rules! json_internal {
    (@array [$($elems:expr,)*]) => { $crate::Value::from(vec![$($elems,)*]) };
    (@array [$($elems:expr),*]) => { $crate::Value::from(vec![$($elems),*]) };
    (@array [$($elems:expr,)*] null $($rest:tt)*) => { $crate::json_internal!(@array [$($elems,)* $crate::json_internal!(null)] $($rest)*) };
    (@array [$($elems:expr,)*] true $($rest:tt)*) => { $crate::json_internal!(@array [$($elems,)* $crate::json_internal!(true)] $($rest)*) };
    (@array [$($elems:expr,)*] false $($rest:tt)*) => { $crate::json_internal!(@array [$($elems,)* $crate::json_internal!(false)] $($rest)*) };
    (@array [$($elems:expr,)*] [$($array:tt)*] $($rest:tt)*) => { $crate::json_internal!(@array [$($elems,)* $crate::json_internal!([$($array)*])] $($rest)*) };
    (@array [$($elems:expr,)*] {$($map:tt)*} $($rest:tt)*) => { $crate::json_internal!(@array [$($elems,)* $crate::json_internal!({$($map)*})] $($rest)*) };
    (@array [$($elems:expr,)*] $next:literal, $($rest:tt)*) => { $crate::json_internal!(@array [$($elems,)* $crate::Lit::lit($next),] $($rest)*) };
    (@array [$($elems:expr,)*] $last:literal) => { $crate::json_internal!(@array [$($elems,)* $crate::Lit::lit($last)]) };
    (@array [$($elems:expr,)*] $next:expr, $($rest:tt)*) => { $crate::json_internal!(@array [$($elems,)* $crate::json_internal!($next),] $($rest)*) };
    (@array [$($elems:expr,)*] $last:expr) => { $crate::json_internal!(@array [$($elems,)* $crate::json_internal!($last)]) };
    (@array [$($elems:expr),*] , $($rest:tt)*) => { $crate::json_internal!(@array [$($elems,)*] $($rest)*) };

    (@object $object:ident () () ()) => {};
    (@object $object:ident [$($key:tt)+] ($value:expr) , $($rest:tt)*) => {
        let _ = $object.insert(($($key)+), $value);
        $crate::json_internal!(@object $object () ($($rest)*) ($($rest)*));
    };
    (@object $object:ident [$($key:tt)+] ($value:expr)) => { let _ = $object.insert(($($key)+), $value); };
    (@object $object:ident ($($key:tt)+) (: null $($rest:tt)*) $copy:tt) => { $crate::json_internal!(@object $object [$($key)+] ($crate::json_internal!(null)) $($rest)*); };
    (@object $object:ident ($($key:tt)+) (: true $($rest:tt)*) $copy:tt) => { $crate::json_internal!(@object $object [$($key)+] ($crate::json_internal!(true)) $($rest)*); };
    (@object $object:ident ($($key:tt)+) (: false $($rest:tt)*) $copy:tt) => { $crate::json_internal!(@object $object [$($key)+] ($crate::json_internal!(false)) $($rest)*); };
    (@object $object:ident ($($key:tt)+) (: [$($array:tt)*] $($rest:tt)*) $copy:tt) => { $crate::json_internal!(@object $object [$($key)+] ($crate::json_internal!([$($array)*])) $($rest)*); };
    (@object $object:ident ($($key:tt)+) (: {$($map:tt)*} $($rest:tt)*) $copy:tt) => { $crate::json_internal!(@object $object [$($key)+] ($crate::json_internal!({$($map)*})) $($rest)*); };
    (@object $object:ident ($($key:tt)+) (: $value:literal , $($rest:tt)*) $copy:tt) => { $crate::json_internal!(@object $object [$($key)+] ($crate::Lit::lit($value)) , $($rest)*); };
    (@object $object:ident ($($key:tt)+) (: $value:literal) $copy:tt) => { $crate::json_internal!(@object $object [$($key)+] ($crate::Lit::lit($value))); };
    (@object $object:ident ($($key:tt)+) (: $value:expr , $($rest:tt)*) $copy:tt) => { $crate::json_internal!(@object $object [$($key)+] ($crate::json_internal!($value)) , $($rest)*); };
    (@object $object:ident ($($key:tt)+) (: $value:expr) $copy:tt) => { $crate::json_internal!(@object $object [$($key)+] ($crate::json_internal!($value))); };
    (@object $object:ident ($($key:tt)+) (:) $copy:tt) => { $crate::json_internal!(); };
    (@object $object:ident ($($key:tt)+) () $copy:tt) => { $crate::json_internal!(); };
    (@object $object:ident ($key:literal) (: $($rest:tt)*) $copy:tt) => {
        $crate::json_internal!(@object $object [$key] (: $($rest)*) (: $($rest)*));
    };
    (@object $object:ident ($($key:tt)*) ($tt:tt $($rest:tt)*) $copy:tt) => {
        $crate::json_internal!(@object $object ($($key)* $tt) ($($rest)*) ($($rest)*));
    };

    (null) => { $crate::Value::Null };
    (true) => { $crate::Value::Bool(true) };
    (false) => { $crate::Value::Bool(false) };
    ([]) => { $crate::Value::from(::std::vec::Vec::<$crate::Value>::new()) };
    ([ $($tt:tt)+ ]) => { $crate::json_internal!(@array [] $($tt)+) };
    ({}) => { $crate::Value::from($crate::Map::new()) };
    ({ $($tt:tt)+ }) => {
        $crate::Value::from({
            let mut object = $crate::Map::new();
            $crate::json_internal!(@object object () ($($tt)+) ($($tt)+));
            object
        })
    };
    ($lit:literal) => { $crate::Lit::lit($lit) };
    ($other:expr) => { $crate::ToJs::to_js(&$other) };
}

// ---------- serde: the marker JSON recordings and the bridge use ----------

impl serde::Serialize for Value {
    fn serialize<S: serde::Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        use serde::ser::{SerializeMap, SerializeSeq};
        match self {
            Value::Null => s.serialize_unit(),
            Value::Undefined => {
                let mut m = s.serialize_map(Some(1))?;
                m.serialize_entry("$undefined", &true)?;
                m.end()
            }
            Value::Bool(b) => s.serialize_bool(*b),
            Value::Number(n) => {
                let marker = if n.is_nan() {
                    Some("NaN")
                } else if n.is_infinite() {
                    Some(if *n > 0.0 { "Infinity" } else { "-Infinity" })
                } else if *n == 0.0 && n.is_sign_negative() {
                    Some("-0")
                } else {
                    None
                };
                match marker {
                    Some(text) => {
                        let mut m = s.serialize_map(Some(1))?;
                        m.serialize_entry("$num", text)?;
                        m.end()
                    }
                    None if n.fract() == 0.0 && n.abs() < 9_007_199_254_740_992.0 => {
                        s.serialize_i64(*n as i64)
                    }
                    None => s.serialize_f64(*n),
                }
            }
            Value::String(t) => s.serialize_str(t),
            Value::Array(a) => {
                let mut seq = s.serialize_seq(Some(a.len()))?;
                for v in a.iter() {
                    seq.serialize_element(v)?;
                }
                seq.end()
            }
            Value::Object(o) => {
                let mut m = s.serialize_map(Some(o.len()))?;
                for (k, v) in o.iter() {
                    m.serialize_entry(k, v)?;
                }
                m.end()
            }
        }
    }
}

impl<'de> serde::Deserialize<'de> for Value {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        struct Visitor;
        impl<'de> serde::de::Visitor<'de> for Visitor {
            type Value = Value;
            fn expecting(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
                f.write_str("a JSON value")
            }
            fn visit_unit<E>(self) -> Result<Value, E> {
                Ok(Value::Null)
            }
            fn visit_none<E>(self) -> Result<Value, E> {
                Ok(Value::Null)
            }
            fn visit_bool<E>(self, b: bool) -> Result<Value, E> {
                Ok(Value::Bool(b))
            }
            fn visit_i64<E>(self, n: i64) -> Result<Value, E> {
                Ok(Value::Number(n as f64))
            }
            fn visit_u64<E>(self, n: u64) -> Result<Value, E> {
                Ok(Value::Number(n as f64))
            }
            fn visit_f64<E>(self, n: f64) -> Result<Value, E> {
                Ok(Value::Number(n))
            }
            fn visit_str<E>(self, s: &str) -> Result<Value, E> {
                Ok(Value::from(s))
            }
            fn visit_string<E>(self, s: String) -> Result<Value, E> {
                Ok(Value::from(s))
            }
            fn visit_seq<A: serde::de::SeqAccess<'de>>(
                self,
                mut seq: A,
            ) -> Result<Value, A::Error> {
                let mut list = Vec::with_capacity(seq.size_hint().unwrap_or(0));
                while let Some(v) = seq.next_element()? {
                    list.push(v);
                }
                Ok(Value::from(list))
            }
            fn visit_map<A: serde::de::MapAccess<'de>>(
                self,
                mut access: A,
            ) -> Result<Value, A::Error> {
                let mut map = Map::with_capacity(access.size_hint().unwrap_or(0));
                while let Some((k, v)) = access.next_entry::<String, Value>()? {
                    map.insert(k, v);
                }
                Ok(unmark(map))
            }
        }
        d.deserialize_any(Visitor)
    }
}

/// One-key marker objects back to the values they stand for.
fn unmark(map: Map) -> Value {
    if map.len() == 1 {
        if map.get("$undefined") == Some(&Value::Bool(true)) {
            return Value::Undefined;
        }
        if let Some(Value::String(text)) = map.get("$num") {
            let n = match &**text {
                "NaN" => Some(f64::NAN),
                "Infinity" => Some(f64::INFINITY),
                "-Infinity" => Some(f64::NEG_INFINITY),
                "-0" => Some(-0.0),
                _ => None,
            };
            if let Some(n) = n {
                return Value::Number(n);
            }
        }
    }
    Value::from(map)
}

impl From<serde_json::Value> for Value {
    fn from(v: serde_json::Value) -> Self {
        match v {
            serde_json::Value::Null => Value::Null,
            serde_json::Value::Bool(b) => Value::Bool(b),
            serde_json::Value::Number(n) => Value::Number(n.as_f64().unwrap_or(f64::NAN)),
            serde_json::Value::String(s) => Value::from(s),
            serde_json::Value::Array(a) => {
                Value::from(a.into_iter().map(Value::from).collect::<Vec<_>>())
            }
            serde_json::Value::Object(o) => {
                unmark(o.into_iter().map(|(k, v)| (k, Value::from(v))).collect())
            }
        }
    }
}

impl From<Value> for serde_json::Value {
    fn from(v: Value) -> Self {
        serde_json::to_value(&v).unwrap_or(serde_json::Value::Null)
    }
}
