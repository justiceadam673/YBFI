import { Document, Font, Image, Link, Page, pdf, StyleSheet, Text, View } from "@react-pdf/renderer";
import { COLOURS, FOOTER, footerOf, HEADER, PAGE, type TextSize } from "@/lib/letterDesign";
import { type Letter, type Letterhead, readBlocks, readBold } from "@/lib/letters";

Font.register({
  family: "Archivo",
  fonts: [
    { src: "/letter/Archivo-Regular.ttf", fontWeight: 400 },
    { src: "/letter/Archivo-Bold.ttf", fontWeight: 700 },
  ],
});
// Words are never broken with a hyphen.
Font.registerHyphenationCallback((word) => [word]);

const styles = StyleSheet.create({
  page: { fontFamily: "Archivo", color: COLOURS.ink, paddingTop: PAGE.margin, paddingBottom: FOOTER.height + 26, paddingHorizontal: PAGE.margin },
  header: { width: PAGE.width, height: HEADER.height, marginTop: -PAGE.margin, marginLeft: -PAGE.margin, marginBottom: 8 },
  bold: { fontWeight: 700 },
  row: { flexDirection: "row" },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, height: FOOTER.height, paddingHorizontal: PAGE.margin, backgroundColor: COLOURS.blue, borderTopWidth: 5, borderTopColor: COLOURS.flame, color: "#fff", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  small: { fontSize: 8.5, lineHeight: 1.5, color: "#fff", textDecoration: "none" },
});

const Rich = ({ text }: { text: string }) => readBold(text).map((piece, index) => (piece.bold ? <Text key={index} style={styles.bold}>{piece.text}</Text> : piece.text));

const Body = ({ body, gap }: { body: string; gap: number }) =>
  readBlocks(body).map((block, index) => {
    if (block.kind === "paragraph") return <Text key={index} style={{ marginBottom: gap }} orphans={2} widows={2}><Rich text={block.text} /></Text>;
    if (block.kind === "heading") return <Text key={index} style={[styles.bold, { marginBottom: gap / 2, color: COLOURS.blue }]} minPresenceAhead={40}>{block.text}</Text>;
    if (block.kind === "table") {
      return (
        <View key={index} style={{ marginBottom: gap, borderTopWidth: 1, borderColor: COLOURS.line }}>
          {block.rows.map((row, line) => (
            <View key={line} wrap={false} style={[styles.row, { borderBottomWidth: 1, borderColor: COLOURS.line, paddingVertical: 4 }]}>
              {row.map((cell, column) => <Text key={column} style={{ flex: 1, paddingRight: 8 }}><Rich text={cell} /></Text>)}
            </View>
          ))}
        </View>
      );
    }
    return (
      <View key={index} style={{ marginBottom: gap }}>
        {block.items.map((item, line) => (
          <View key={line} style={[styles.row, { marginBottom: line < block.items.length - 1 ? gap / 3 : 0 }]}>
            <Text style={[styles.bold, { width: 22, color: COLOURS.blue }]}>{item.mark}</Text>
            <Text style={{ flex: 1 }}><Rich text={item.text} /></Text>
          </View>
        ))}
      </View>
    );
  });

const LetterPdf = ({ letter, details, size }: { letter: Letter; details: Letterhead; size: number }) => {
  const { contacts, links, codes } = footerOf(details);
  const gap = size * 0.85;
  return (
    <Document title={letter.subject || "Letter"} author="Young Builders Foundation International">
      <Page size="A4" style={styles.page}>
        <Image src={HEADER.src} style={styles.header} />
        {/* Not set on the page itself: a line height there hides the page number. */}
        <View style={{ fontSize: size, lineHeight: 1.45 }}>
          {(letter.date || letter.reference) && (
            <View style={[styles.row, { justifyContent: "space-between", marginBottom: gap }]}>
              <Text>{letter.date}</Text>
              {letter.reference ? <Text>Ref: {letter.reference}</Text> : null}
            </View>
          )}
          {letter.recipient ? <Text style={{ marginBottom: gap }}>{letter.recipient}</Text> : null}
          {letter.salutation ? <Text style={{ marginBottom: gap }}>{letter.salutation}</Text> : null}
          {letter.subject ? <Text style={[styles.bold, { fontSize: size + 3, lineHeight: 1.25, color: COLOURS.blue, marginBottom: gap }]} minPresenceAhead={40}>{letter.subject}</Text> : null}
          <Body body={letter.body} gap={gap} />
          {(letter.closing || letter.signatory || letter.role) && (
            <View wrap={false} style={{ marginTop: gap / 2 }}>
              <Text>{letter.closing}</Text>
              {/* Room to sign by hand. */}
              <View style={{ height: 40 }} />
              {letter.signatory ? <Text style={styles.bold}>{letter.signatory}</Text> : null}
              {letter.role ? <Text>{letter.role}</Text> : null}
            </View>
          )}
          {letter.copies ? <Text style={{ marginTop: gap, fontSize: size - 1.5 }}>{letter.copies}</Text> : null}
        </View>

        <Text
          fixed
          style={{ position: "absolute", right: PAGE.margin, bottom: FOOTER.height + 6, fontSize: 8.5 }}
          render={({ pageNumber, totalPages }) => (totalPages > 1 ? `Page ${pageNumber} of ${totalPages}` : "")}
        />
        <View fixed style={styles.footer}>
          <View>
            {details.motto ? <Text style={[styles.bold, { fontSize: 11, color: COLOURS.flame, marginBottom: 6 }]}>{details.motto}</Text> : null}
            <View style={styles.row}>
              <View style={{ marginRight: 22 }}>
                {contacts.map((contact) => <Text key={contact} style={styles.small}>{contact}</Text>)}
              </View>
              <View>
                {links.map((link) => <Link key={link.url} src={link.url} style={styles.small}>{link.text}</Link>)}
              </View>
            </View>
          </View>
          <View style={styles.row}>
            {codes.map((code) => (
              <Link key={code.label} src={code.url} style={{ marginLeft: 12, textDecoration: "none" }}>
                <View style={{ alignItems: "center" }}>
                  <Image src={code.picture} style={{ width: FOOTER.qr, height: FOOTER.qr, borderRadius: 4 }} />
                  <Text style={[styles.small, styles.bold, { fontSize: 7.5, marginTop: 3 }]}>{code.label}</Text>
                </View>
              </Link>
            ))}
          </View>
        </View>
      </Page>
    </Document>
  );
};

export const makePdf = (letter: Letter, details: Letterhead, size: TextSize) => pdf(<LetterPdf letter={letter} details={details} size={Number(size)} />).toBlob();
