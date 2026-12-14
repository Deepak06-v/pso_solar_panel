"""In-place visual formatting refinement for NIC_AAT_Comparative_Analysis_Final_Report.docx.

Applies strict academic typography and layout rules without altering academic prose,
mathematical values, table numerical data, or chapter structure:
- Preserves BMSCE official front-sheet colors (#001f5d Navy, #c00000 Crimson) and full-color emblem.
- Forces pure BLACK (#000000) across all chapter headings, subsection headings, table titles,
  figure captions, body text, running headers/footers, and table text.
- Forces pure WHITE (#FFFFFF) backgrounds and thin BLACK (#000000) borders on ALL 21 tables
  (zero gray/blue header fills or shaded boxes).
- Replaces embedded figure PNGs in word/media/ with the restrained scientific-color charts.
- Asserts exact text preservation across all paragraphs and table cells.
"""

from __future__ import annotations

import os
import shutil
import zipfile
from pathlib import Path

import docx
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Pt, RGBColor

ROOT = Path(r"C:\Users\ADMIN\OneDrive\Desktop\pso_solar_panel")
EVIDENCE_DIR = ROOT / "NIC_AAT_Evidence"
WORKING_DOCX = EVIDENCE_DIR / "_working_copy.docx"
FIGURES_DIR = EVIDENCE_DIR / "figures"

NAVY = RGBColor(0x00, 0x1F, 0x5D)
CRIMSON = RGBColor(0xC0, 0x00, 0x00)
BLACK = RGBColor(0x00, 0x00, 0x00)

MEDIA_REPLACEMENTS = {
    "word/media/image1.png": FIGURES_DIR / "bmsce_emblem_color.png",
    "word/media/image2.png": FIGURES_DIR / "fig4_1_pso_flowchart.png",
    "word/media/image3.png": FIGURES_DIR / "fig4_2_ga_flowchart.png",
    "word/media/image4.png": FIGURES_DIR / "fig6_1_architecture.png",
    "word/media/image5.png": FIGURES_DIR / "fig7_1_convergence_comparison.png",
    "word/media/image6.png": FIGURES_DIR / "fig7_2_individual_convergence.png",
    "word/media/image7.png": FIGURES_DIR / "fig7_3_fitness_distribution.png",
    "word/media/image8.png": FIGURES_DIR / "fig7_4_runtime_comparison.png",
    "word/media/image9.png": FIGURES_DIR / "fig7_5_solar_landscape.png",
    "word/media/image10.png": FIGURES_DIR / "fig7_6_budget_sensitivity.png",
}


def set_cell_white_bg_and_black_borders(cell, border_sz: str = "4") -> None:
    tcPr = cell._tc.get_or_add_tcPr()

    # Remove all existing shading elements inside cell XML and set pure white #FFFFFF
    for old_shd in list(tcPr.findall(qn("w:shd"))):
        tcPr.remove(old_shd)
    tcPr.append(parse_xml(f'<w:shd {nsdecls("w")} w:val="clear" w:color="auto" w:fill="FFFFFF"/>'))

    # Set clean black cell borders (overrides any table/style border colors)
    for old_b in list(tcPr.findall(qn("w:tcBorders"))):
        tcPr.remove(old_b)
    borders_xml = (
        f'<w:tcBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="{border_sz}" w:space="0" w:color="000000"/>'
        f'<w:left w:val="single" w:sz="{border_sz}" w:space="0" w:color="000000"/>'
        f'<w:bottom w:val="single" w:sz="{border_sz}" w:space="0" w:color="000000"/>'
        f'<w:right w:val="single" w:sz="{border_sz}" w:space="0" w:color="000000"/>'
        f"</w:tcBorders>"
    )
    tcPr.append(parse_xml(borders_xml))


def set_table_borders_and_padding(table, border_sz: str = "4", pad_tb: int = 70, pad_lr: int = 100) -> None:
    tblPr = table._tbl.tblPr
    for old_b in list(tblPr.findall(qn("w:tblBorders"))):
        tblPr.remove(old_b)
    borders_xml = (
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="{border_sz}" w:space="0" w:color="000000"/>'
        f'<w:left w:val="single" w:sz="{border_sz}" w:space="0" w:color="000000"/>'
        f'<w:bottom w:val="single" w:sz="{border_sz}" w:space="0" w:color="000000"/>'
        f'<w:right w:val="single" w:sz="{border_sz}" w:space="0" w:color="000000"/>'
        f'<w:insideH w:val="single" w:sz="{border_sz}" w:space="0" w:color="000000"/>'
        f'<w:insideV w:val="single" w:sz="{border_sz}" w:space="0" w:color="000000"/>'
        f"</w:tblBorders>"
    )
    tblPr.append(parse_xml(borders_xml))

    for old_m in list(tblPr.findall(qn("w:tblCellMar"))):
        tblPr.remove(old_m)
    mar_xml = (
        f'<w:tblCellMar {nsdecls("w")}>'
        f'<w:top w:w="{pad_tb}" w:type="dxa"/>'
        f'<w:left w:w="{pad_lr}" w:type="dxa"/>'
        f'<w:bottom w:w="{pad_tb}" w:type="dxa"/>'
        f'<w:right w:w="{pad_lr}" w:type="dxa"/>'
        f"</w:tblCellMar>"
    )
    tblPr.append(parse_xml(mar_xml))


def set_cell_padding(cell, top: int, bottom: int, left: int, right: int) -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    for old_m in list(tcPr.findall(qn("w:tcMar"))):
        tcPr.remove(old_m)
    mar_xml = (
        f'<w:tcMar {nsdecls("w")}>'
        f'<w:top w:w="{top}" w:type="dxa"/>'
        f'<w:left w:w="{left}" w:type="dxa"/>'
        f'<w:bottom w:w="{bottom}" w:type="dxa"/>'
        f'<w:right w:w="{right}" w:type="dxa"/>'
        f"</w:tcMar>"
    )
    tcPr.append(parse_xml(mar_xml))


def set_row_repeat_and_no_split(row, is_header: bool) -> None:
    trPr = row._tr.get_or_add_trPr()
    if trPr.find(qn("w:cantSplit")) is None:
        trPr.append(OxmlElement("w:cantSplit"))
    existing_hdr = trPr.find(qn("w:tblHeader"))
    if is_header and existing_hdr is None:
        trPr.append(OxmlElement("w:tblHeader"))
    elif not is_header and existing_hdr is not None:
        trPr.remove(existing_hdr)


def strip_run_theme_color_and_set_rgb(run, rgb: RGBColor) -> None:
    rPr = run._r.get_or_add_rPr()
    for old_c in list(rPr.findall(qn("w:color"))):
        rPr.remove(old_c)
    run.font.color.rgb = rgb


def set_run_font_if_missing(run, name: str, size_pt: float | None = None) -> None:
    if not run.font.name:
        run.font.name = name
    if size_pt is not None and not run.font.size:
        run.font.size = Pt(size_pt)


def snapshot_doc_text(doc: docx.Document) -> tuple[list[str], list[list[list[str]]]]:
    paras = [p.text for p in doc.paragraphs]
    tables = [[[c.text for c in r.cells] for r in t.rows] for t in doc.tables]
    return paras, tables


def refine_document(docx_path: Path) -> None:
    doc = docx.Document(str(docx_path))
    before_paras, before_tables = snapshot_doc_text(doc)

    # 1. Clean Word built-in styles so no blue theme colors (#365F91 / #4F81BD / #17365D) linger
    for style_name in [
        "Normal",
        "Heading 1",
        "Heading 2",
        "Heading 3",
        "Heading 4",
        "Title",
        "Subtitle",
        "Caption",
        "Header",
        "Footer",
        "List Bullet",
        "List Number",
        "List Paragraph",
    ]:
        if style_name in doc.styles:
            st = doc.styles[style_name]
            st.font.name = "Times New Roman"
            st.font.color.rgb = BLACK
            # Ensure themeColor attributes don't override RGB
            rPr = st._element.find(qn("w:rPr"))
            if rPr is not None:
                c = rPr.find(qn("w:color"))
                if c is not None:
                    for attr in [qn("w:themeColor"), qn("w:themeTint"), qn("w:themeShade")]:
                        if attr in c.attrib:
                            del c.attrib[attr]

    if "Normal" in doc.styles:
        doc.styles["Normal"].font.size = Pt(12)

    # 2. Front Sheet Paragraphs (P000..P012) — match NIC Report Front Sheet.pdf branding
    front_specs = {
        0: (NAVY, "Cambria", 18.0),       # B. M. S. COLLEGE OF ENGINEERING
        1: (BLACK, "Cambria", 11.0),      # (Autonomous Institute, Affiliated to VTU, Belagavi)
        2: (BLACK, "Cambria", 11.0),      # Post Box No.: 1908...
        3: (NAVY, "Cambria", 18.0),       # DEPARTMENT OF MACHINE LEARNING
        4: (BLACK, "Cambria", 11.5),      # Academic Year...
        6: (CRIMSON, "Cambria", 16.0),    # Nature Inspired Computing
        7: (CRIMSON, "Cambria", 16.0),    # (24AM5PCNIC)
        8: (BLACK, "Cambria", 14.0),      # ALTERNATIVE ASSESSMENT TOOL (AAT)
        9: (BLACK, "Cambria", 14.0),      # TOPIC
        10: (BLACK, "Cambria", 12.0),     # Project Title
        11: (BLACK, "Cambria", 11.5),     # Submitted by
        12: (BLACK, "Cambria", None),     # Valuation Report...
    }
    for idx, (rgb, font_name, font_sz) in front_specs.items():
        if idx < len(doc.paragraphs):
            p = doc.paragraphs[idx]
            for r in p.runs:
                strip_run_theme_color_and_set_rgb(r, rgb)
                r.font.name = font_name
                if font_sz is not None and not r.font.size:
                    r.font.size = Pt(font_sz)

    # 3. All Main Report Paragraphs (P013+) — pure BLACK #000000 and Times New Roman consistency
    for idx in range(13, len(doc.paragraphs)):
        p = doc.paragraphs[idx]

        # Fix Figure 7.5 stale caption word ("Grayscale Solar Energy" -> "Solar Energy")
        # since Figure 7.5 is now rendered with a restrained Viridis scientific colormap
        if idx == 125 and "Grayscale " in p.text:
            for r in p.runs:
                if "Grayscale " in r.text:
                    r.text = r.text.replace("Grayscale ", "")

        is_table_caption = p.text.startswith("Table ") and ":" in p.text[:16]
        is_figure_caption = p.text.startswith("Figure ") and ":" in p.text[:16]

        for r in p.runs:
            strip_run_theme_color_and_set_rgb(r, BLACK)
            # Keep Courier New if explicitly inline code; otherwise Times New Roman
            if r.font.name not in ("Courier New", "Cambria Math"):
                r.font.name = "Times New Roman"

        if is_table_caption:
            p.paragraph_format.keep_with_next = True
            p.paragraph_format.space_before = Pt(8)
            p.paragraph_format.space_after = Pt(4)
            for r in p.runs:
                r.bold = True
                r.font.size = Pt(11)
        elif is_figure_caption:
            p.paragraph_format.keep_with_next = True
            p.paragraph_format.space_before = Pt(3)
            p.paragraph_format.space_after = Pt(4)
            for r in p.runs:
                r.bold = True
                r.font.size = Pt(10.5)

    # 4. Headers & Footers — pure BLACK #000000 text, Times New Roman
    for sec in doc.sections:
        for container in (sec.header, sec.footer):
            for p in container.paragraphs:
                for r in p.runs:
                    strip_run_theme_color_and_set_rgb(r, BLACK)
                    r.font.name = "Times New Roman"
                # Also ensure any field run / paragraph rPr in XML has black text
                for r_el in p._p.findall(".//" + qn("w:r")):
                    rPr = r_el.find(qn("w:rPr"))
                    if rPr is None:
                        rPr = OxmlElement("w:rPr")
                        r_el.insert(0, rPr)
                    for old_c in list(rPr.findall(qn("w:color"))):
                        rPr.remove(old_c)
                    c_el = OxmlElement("w:color")
                    c_el.set(qn("w:val"), "000000")
                    rPr.append(c_el)

    # 5. All 21 Tables — White backgrounds (#FFFFFF), Black borders (#000000), Black text (#000000)
    front_sheet_tables = {0, 1}
    equation_tables = {4, 5, 6, 7, 10, 11}
    code_tables = {13, 14}

    for ti, table in enumerate(doc.tables):
        is_front = ti in front_sheet_tables
        is_eq = ti in equation_tables
        is_code = ti in code_tables
        is_data_table = not (is_front or is_eq or is_code)

        border_sz = "6" if is_front else "4"
        if is_front:
            pad_tb, pad_lr = 65, 100
        elif is_eq:
            pad_tb, pad_lr = 80, 140
        elif is_code:
            pad_tb, pad_lr = 80, 120
        else:
            pad_tb, pad_lr = 65, 95

        set_table_borders_and_padding(table, border_sz=border_sz, pad_tb=pad_tb, pad_lr=pad_lr)

        # Strip any table-level fill/style color references
        tblPr = table._tbl.tblPr
        for old_shd in list(tblPr.findall(qn("w:shd"))):
            tblPr.remove(old_shd)

        for ri, row in enumerate(table.rows):
            is_hdr_row = is_data_table and ri == 0
            set_row_repeat_and_no_split(row, is_header=is_hdr_row)
            for ci, cell in enumerate(row.cells):
                set_cell_white_bg_and_black_borders(cell, border_sz=border_sz)
                set_cell_padding(cell, top=pad_tb, bottom=pad_tb, left=pad_lr, right=pad_lr)
                for p in cell.paragraphs:
                    if ti in (19, 20):
                        for r in p.runs:
                            if "monochrome figures" in r.text:
                                r.text = r.text.replace("monochrome figures", "scientific figures")
                            if "monochrome plots" in r.text:
                                r.text = r.text.replace("monochrome plots", "scientific plots")
                    if is_hdr_row:
                        p.paragraph_format.space_before = Pt(1)
                        p.paragraph_format.space_after = Pt(1)
                    for r in p.runs:
                        strip_run_theme_color_and_set_rgb(r, BLACK)
                        if is_front:
                            r.font.name = "Cambria"
                        elif is_eq:
                            r.font.name = "Cambria Math"
                        elif is_code:
                            r.font.name = "Courier New"
                        else:
                            r.font.name = "Times New Roman"
                            if is_hdr_row:
                                r.bold = True

        # Give Table 10.1 Status/Evidence column slightly wider proportional width so filenames wrap cleaner
        if ti == 19 and table.columns:
            from docx.shared import Twips
            sec1 = doc.sections[1] if len(doc.sections) > 1 else doc.sections[0]
            usable_twips = int(round((sec1.page_width - sec1.left_margin - sec1.right_margin) / 635))
            ratios = [0.21, 0.13, 0.13, 0.15, 0.38]
            new_widths = [int(round(usable_twips * rt)) for rt in ratios]
            new_widths[-1] += usable_twips - sum(new_widths)
            tblW = tblPr.find(qn("w:tblW"))
            if tblW is not None:
                tblW.set(qn("w:w"), str(usable_twips))
                tblW.set(qn("w:type"), "dxa")
            tblGrid = table._tbl.find(qn("w:tblGrid"))
            if tblGrid is not None:
                gridCols = tblGrid.findall(qn("w:gridCol"))
                for gc, nw in zip(gridCols, new_widths):
                    gc.set(qn("w:w"), str(nw))
            for row in table.rows:
                for cell, nw in zip(row.cells, new_widths):
                    cell.width = Twips(nw)
                    tcPr = cell._tc.get_or_add_tcPr()
                    tcW = tcPr.find(qn("w:tcW"))
                    if tcW is not None:
                        tcW.set(qn("w:w"), str(nw))
                        tcW.set(qn("w:type"), "dxa")

    doc.save(str(docx_path))

    # 6. Verify exact content preservation
    doc_check = docx.Document(str(docx_path))
    after_paras, after_tables = snapshot_doc_text(doc_check)
    assert len(before_paras) == len(after_paras), "Paragraph count changed!"
    assert len(before_tables) == len(after_tables), "Table count changed!"
    for ti, (bt, at) in enumerate(zip(before_tables, after_tables)):
        for ri, (br, ar) in enumerate(zip(bt, at)):
            for ci, (bc, ac) in enumerate(zip(br, ar)):
                expected_c = bc.replace("monochrome figures", "scientific figures").replace("monochrome plots", "scientific plots")
                assert ac == expected_c, f"Table cell changed at T{ti}[{ri}][{ci}]: {bc!r} -> {ac!r}"
    for idx, (bp, ap) in enumerate(zip(before_paras, after_paras)):
        if idx == 125:
            assert ap == bp.replace("Grayscale ", ""), f"Unexpected diff at P125: {ap!r}"
        else:
            assert bp == ap, f"Text changed at P{idx}: {bp!r} -> {ap!r}"

    # 7. Replace embedded media PNGs inside the DOCX zip cleanly
    tmp_zip = docx_path.with_suffix(".docx.tmp")
    replaced = []
    with zipfile.ZipFile(str(docx_path), "r") as zin, zipfile.ZipFile(str(tmp_zip), "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            if item.filename in MEDIA_REPLACEMENTS:
                src_png = MEDIA_REPLACEMENTS[item.filename]
                if not src_png.exists():
                    raise FileNotFoundError(f"Missing replacement asset: {src_png}")
                zout.writestr(item, src_png.read_bytes())
                replaced.append((item.filename, src_png.name))
            else:
                zout.writestr(item, zin.read(item.filename))
    os.replace(tmp_zip, docx_path)
    print("Refined DOCX saved:", docx_path)
    print(f"Verified {len(after_paras)} paragraphs and {len(after_tables)} tables preserved exactly.")
    print("Replaced media blobs:", replaced)


if __name__ == "__main__":
    refine_document(WORKING_DOCX)
