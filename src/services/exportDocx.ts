import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, AlignmentType, HeadingLevel, BorderStyle, WidthType, ShadingType, VerticalAlign } from 'docx';
import { saveAs } from 'file-saver';
import { User, KpiRecord, AppStats } from '../types';
import { format } from 'date-fns';

export const exportKpiReport = async (user: User, records: KpiRecord[], stats: AppStats | null) => {
    const tableBorder = { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" };
    const cellBorders = { top: tableBorder, bottom: tableBorder, left: tableBorder, right: tableBorder };

    // Calculate scores
    const totalScore = records.reduce((sum, r) => sum + r.score, 0);

    const tableRows = [
        new TableRow({
            tableHeader: true,
            children: [
                new TableCell({
                    borders: cellBorders,
                    width: { size: 3000, type: WidthType.DXA },
                    shading: { fill: "D5E8F0", type: ShadingType.CLEAR },
                    verticalAlign: VerticalAlign.CENTER,
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Hoạt động", bold: true })] })]
                }),
                new TableCell({
                    borders: cellBorders,
                    width: { size: 2000, type: WidthType.DXA },
                    shading: { fill: "D5E8F0", type: ShadingType.CLEAR },
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Danh mục", bold: true })] })]
                }),
                new TableCell({
                    borders: cellBorders,
                    width: { size: 1500, type: WidthType.DXA },
                    shading: { fill: "D5E8F0", type: ShadingType.CLEAR },
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Thời kỳ", bold: true })] })]
                }),
                new TableCell({
                    borders: cellBorders,
                    width: { size: 1500, type: WidthType.DXA },
                    shading: { fill: "D5E8F0", type: ShadingType.CLEAR },
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Trạng thái", bold: true })] })]
                }),
                new TableCell({
                    borders: cellBorders,
                    width: { size: 1360, type: WidthType.DXA },
                    shading: { fill: "D5E8F0", type: ShadingType.CLEAR },
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Điểm", bold: true })] })]
                })
            ]
        }),
        ...records.map(r => new TableRow({
            children: [
                new TableCell({
                    borders: cellBorders,
                    width: { size: 3000, type: WidthType.DXA },
                    children: [
                        new Paragraph({ children: [new TextRun({ text: r.title, bold: true })] }),
                        new Paragraph({ children: [new TextRun({ text: r.description, size: 20 })] }) // size 20 = 10pt
                    ]
                }),
                new TableCell({
                    borders: cellBorders,
                    width: { size: 2000, type: WidthType.DXA },
                    children: [new Paragraph({ children: [new TextRun(r.category_name)] })]
                }),
                new TableCell({
                    borders: cellBorders,
                    width: { size: 1500, type: WidthType.DXA },
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun(r.period_value)] })]
                }),
                new TableCell({
                    borders: cellBorders,
                    width: { size: 1500, type: WidthType.DXA },
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun(r.status)] })]
                }),
                new TableCell({
                    borders: cellBorders,
                    width: { size: 1360, type: WidthType.DXA },
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun(r.score.toString())] })]
                }),
            ]
        }))
    ];

    const doc = new Document({
        styles: {
            default: { document: { run: { font: "Arial", size: 24 } } }, // 12pt
            paragraphStyles: [
                {
                    id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
                    run: { size: 32, bold: true, color: "000000", font: "Arial" },
                    paragraph: { spacing: { before: 240, after: 240 }, outlineLevel: 0 }
                },
                {
                    id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
                    run: { size: 28, bold: true, color: "000000", font: "Arial" },
                    paragraph: { spacing: { before: 180, after: 180 }, outlineLevel: 1 }
                },
            ]
        },
        sections: [{
            properties: { page: { margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
            children: [
                new Paragraph({ heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER, children: [new TextRun("BÁO CÁO KẾT QUẢ KPI GIẢNG VIÊN")] }),

                new Paragraph({ spacing: { before: 200, after: 100 }, children: [new TextRun({ text: "Thông tin giảng viên:", bold: true })] }),
                new Paragraph({ children: [new TextRun(`- Họ tên: ${user.full_name}`)] }),
                new Paragraph({ children: [new TextRun(`- Vai trò: ${user.role}`)] }),
                new Paragraph({ children: [new TextRun(`- Đơn vị: ${user.department}`)] }),

                new Paragraph({ spacing: { before: 200, after: 100 }, children: [new TextRun({ text: "Thống kê tổng quan:", bold: true })] }),
                new Paragraph({ children: [new TextRun(`- Tổng minh chứng: ${stats?.summary.total || 0}`)] }),
                new Paragraph({ children: [new TextRun(`- Tổng điểm tự đánh giá: ${totalScore}`)] }),

                new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun("Chi tiết các hoạt động")] }),

                new Table({
                    columnWidths: [3000, 2000, 1500, 1500, 1360],
                    margins: { top: 100, bottom: 100, left: 100, right: 100 },
                    rows: tableRows
                }),

                new Paragraph({ spacing: { before: 400 }, alignment: AlignmentType.RIGHT, children: [new TextRun(`Ngày xuất báo cáo: ${format(new Date(), 'dd/MM/yyyy')}`)] })
            ]
        }]
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, `BaoCao_KPI_${user.username}_${format(new Date(), 'yyyyMMdd')}.docx`);
};
