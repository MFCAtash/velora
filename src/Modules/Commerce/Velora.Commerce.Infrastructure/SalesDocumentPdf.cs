using System.Globalization;
using System.Text;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// Dependency-free PDF 1.4 writer for the printable quotation document (MVP-0 manual quote).
/// Emits a single A4 page of plain Helvetica text lines; the document body is integrity-checked
/// upstream (SHA-256 snapshot digest) and this writer never invents content.
/// </summary>
internal static class SalesDocumentPdf
{
    private const int MarginLeft = 50;
    private const int MarginTop = 800;
    private const int MarginBottom = 60;
    private const int FontSize = 11;
    private const int LineHeight = 16;

    public static byte[] Render(IReadOnlyList<string> lines)
    {
        ArgumentNullException.ThrowIfNull(lines);

        var content = new StringBuilder();
        var y = MarginTop;
        foreach (var line in lines)
        {
            if (y <= MarginBottom) break;

            content.Append("BT /F1 ").Append(FontSize.ToString(CultureInfo.InvariantCulture)).Append(" Tf ").Append(MarginLeft.ToString(CultureInfo.InvariantCulture)).Append(' ').Append(y.ToString("F2", CultureInfo.InvariantCulture)).Append(" Td (").Append(Escape(line)).Append(") Tj ET\n");

            y -= LineHeight;
        }

        var contentBytes = Encoding.ASCII.GetBytes(content.ToString());
        var objects = new (int Id, string Body)[]
        {
            (1, "<< /Type /Catalog /Pages 2 0 R >>"),
            (2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
            (3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>"),
            (4, "<< /Length " + contentBytes.Length.ToString(CultureInfo.InvariantCulture) + " >>\nstream\n" + content + "\nendstream"),
            (5, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"),
        };

        var pdf = new StringBuilder();
        pdf.Append("%PDF-1.4\n");
        var offsets = new int[objects.Length + 1];
        for (var i = 0; i < objects.Length; i++)
        {
            var (id, body) = objects[i];
            offsets[id] = pdf.Length;
            pdf.Append(id).Append(" 0 obj\n").Append(body).Append("\nendobj\n");
        }

        var xrefOffset = pdf.Length;
        var xrefText = "xref\n0 " + (objects.Length + 1) + "\n0000000000 65535 f \n";
        for (var i = 1; i <= objects.Length; i++)
        {
            xrefText = xrefText + offsets[i].ToString("D10", CultureInfo.InvariantCulture) + " 00000 n \n";
        }

        pdf.Append(xrefText);
        pdf.Append("trailer\n<< /Size ").Append(objects.Length + 1).Append(" /Root 1 0 R >>\nstartxref\n").Append(xrefOffset).Append("\n%%EOF");

        return Encoding.ASCII.GetBytes(pdf.ToString());
    }

    private static string Escape(string value)
    {
        var sb = new StringBuilder(value.Length);
        foreach (var c in value)
        {
            var ch = c;
            if (ch is '(' or ')' or '\\') sb.Append('\\');
            if (ch > 255) ch = '?'; // WinAnsi single-byte encoding; Latin content only.
            sb.Append(ch);
        }

        return sb.ToString();
    }
}
