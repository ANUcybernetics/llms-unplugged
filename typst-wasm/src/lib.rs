//! The Typst compiler for the browser: an in-memory [`World`] holding the
//! files and fonts the page hands it, and exports to PDF and SVG. It knows
//! nothing about the project's templates, so it only needs rebuilding for a
//! new Typst.

use std::collections::HashMap;
use std::fmt::Write;

use js_sys::{Array, Date, Object};
use typst::comemo;
use typst::diag::{FileError, FileResult, SourceDiagnostic};
use typst::foundations::{Bytes, Datetime, Dict, Duration, Value};
use typst::layout::Abs;
use typst::syntax::{FileId, RootedPath, Source, VirtualPath, VirtualRoot};
use typst::text::{Font, FontBook};
use typst::utils::LazyHash;
use typst::{Library, LibraryExt, World, WorldExt};
use typst_layout::PagedDocument;
use typst_pdf::PdfOptions;
use typst_svg::SvgOptions;
use wasm_bindgen::prelude::*;

/// The Typst version this module was built from.
#[wasm_bindgen]
#[must_use]
pub fn typst_version() -> String {
    typst::utils::version().raw().to_string()
}

#[wasm_bindgen]
#[derive(Default)]
pub struct Compiler {
    files: HashMap<FileId, Bytes>,
    fonts: Vec<Font>,
}

#[wasm_bindgen]
impl Compiler {
    #[wasm_bindgen(constructor)]
    #[must_use]
    pub fn new() -> Self {
        console_error_panic_hook::set_once();
        Self::default()
    }

    /// Put a file where templates can read or import it, replacing any there.
    pub fn add_file(&mut self, path: &str, data: Vec<u8>) -> Result<(), JsError> {
        self.files.insert(file_id(path)?, Bytes::new(data));
        Ok(())
    }

    /// Make an OTF, TTF or TTC font available. Typst can't read woff2.
    pub fn add_font(&mut self, data: Vec<u8>) {
        self.fonts.extend(Font::iter(Bytes::new(data)));
    }

    /// Compile the file at `main` to a PDF, with `inputs` as its `sys.inputs`.
    pub fn pdf(&self, main: &str, inputs: &Object) -> Result<Vec<u8>, JsError> {
        self.export(main, inputs, |document| {
            typst_pdf::pdf(document, &PdfOptions::default())
        })
    }

    /// Compile the file at `main` to one SVG, its pages stacked vertically.
    pub fn svg(&self, main: &str, inputs: &Object) -> Result<String, JsError> {
        self.export(main, inputs, |document| {
            Ok(typst_svg::svg_merged(
                document,
                &SvgOptions::default(),
                Abs::pt(10.0),
            ))
        })
    }
}

impl Compiler {
    fn export<T>(
        &self,
        main: &str,
        inputs: &Object,
        export: impl FnOnce(&PagedDocument) -> typst::diag::SourceResult<T>,
    ) -> Result<T, JsError> {
        let job = Job {
            compiler: self,
            main: file_id(main)?,
            library: LazyHash::new(Library::builder().with_inputs(dict(inputs)).build()),
            book: LazyHash::new(FontBook::from_fonts(&self.fonts)),
        };
        let result = typst::compile::<PagedDocument>(&job)
            .output
            .and_then(|document| export(&document))
            .map_err(|errors| JsError::new(&report(&job, &errors)));
        // Keep what the last few compiles cached, as `typst watch` does.
        comemo::evict(10);
        result
    }
}

/// One compilation: the compiler's files and fonts, with this run's inputs.
struct Job<'a> {
    compiler: &'a Compiler,
    main: FileId,
    library: LazyHash<Library>,
    book: LazyHash<FontBook>,
}

impl World for Job<'_> {
    fn library(&self) -> &LazyHash<Library> {
        &self.library
    }

    fn book(&self) -> &LazyHash<FontBook> {
        &self.book
    }

    fn main(&self) -> FileId {
        self.main
    }

    fn source(&self, id: FileId) -> FileResult<Source> {
        let text =
            String::from_utf8(self.file(id)?.to_vec()).map_err(|_| FileError::InvalidUtf8)?;
        Ok(Source::new(id, text))
    }

    fn file(&self, id: FileId) -> FileResult<Bytes> {
        self.compiler
            .files
            .get(&id)
            .cloned()
            .ok_or_else(|| FileError::NotFound(id.get().vpath().get_with_slash().into()))
    }

    fn font(&self, index: usize) -> Option<Font> {
        self.compiler.fonts.get(index).cloned()
    }

    fn today(&self, offset: Option<Duration>) -> Option<Datetime> {
        let now = Date::new_0();
        // Shifted so that the UTC fields read as the wanted zone's.
        let shift = offset.map_or(-60.0 * now.get_timezone_offset(), |o| o.seconds());
        let local = Date::new(&(now.get_time() + 1000.0 * shift).into());
        Datetime::from_ymd(
            i32::try_from(local.get_utc_full_year()).ok()?,
            u8::try_from(local.get_utc_month() + 1).ok()?,
            u8::try_from(local.get_utc_date()).ok()?,
        )
    }
}

fn file_id(path: &str) -> Result<FileId, JsError> {
    let path = VirtualPath::new(path).map_err(|e| JsError::new(&format!("{path}: {e:?}")))?;
    Ok(RootedPath::new(VirtualRoot::Project, path).intern())
}

/// A JS object's entries as `sys.inputs`, which are always strings.
fn dict(inputs: &Object) -> Dict {
    Object::entries(inputs)
        .iter()
        .filter_map(|entry| {
            let entry = Array::from(&entry);
            let key = entry.get(0).as_string()?;
            let value = entry.get(1).as_string()?;
            Some((key.into(), Value::Str(value.into())))
        })
        .collect()
}

/// Typst's errors as text, each with the file and line it came from.
fn report(world: &dyn World, errors: &[SourceDiagnostic]) -> String {
    let mut out = String::new();
    for error in errors {
        if !out.is_empty() {
            out.push('\n');
        }
        if let Some((path, line)) = locate(world, error) {
            let _ = write!(out, "{path}:{line}: ");
        }
        out.push_str(&error.message);
        for hint in &error.hints {
            let _ = write!(out, " (hint: {})", hint.v);
        }
    }
    out
}

fn locate(world: &dyn World, error: &SourceDiagnostic) -> Option<(&'static str, usize)> {
    let id = error.span.id()?;
    let start = world.range(error.span)?.start;
    let line = world.source(id).ok()?.lines().byte_to_line(start)?;
    Some((id.get().vpath().get_without_slash(), line + 1))
}
