"""Inspect rendered HTML semantics with Python's standard HTML parser.
No browser, network, state, dependency installation or screenshots are used.
"""
import json
import re
import sys
from html.parser import HTMLParser

VOID = set('area base br col embed hr img input link meta param source track wbr'.split())
class Node:
    def __init__(self, tag, attrs, parent=None):
        self.tag, self.attrs, self.parent, self.children = tag, dict(attrs), parent, []
    def text(self):
        if self.tag in ('script', 'style', 'template'):
            return ''
        return ''.join(child if isinstance(child, str) else child.text() for child in self.children).strip()
    def ancestors(self):
        item = self.parent
        while item is not None:
            yield item
            item = item.parent
    def has_class(self, name):
        return name in (self.attrs.get('class') or '').split()

class Document(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node('document', {})
        self.current, self.nodes = self.root, []
    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs, self.current)
        self.current.children.append(node)
        self.nodes.append(node)
        if tag not in VOID:
            self.current = node
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)
    def handle_endtag(self, tag):
        node = self.current
        while node is not self.root:
            if node.tag == tag:
                self.current = node.parent
                return
            node = node.parent
    def handle_data(self, data):
        self.current.children.append(data)
    def handle_comment(self, data):
        self.current.children.append(Node('comment', {'data':data}, self.current))

page = Document()
source = sys.stdin.read()
page.feed(source)
# Settle React's streamed server payloads. Inspect the final server tree rather
# than counting its temporary loading fallback and hidden transport copy twice.
# No script from a page is evaluated. Only literal $RC boundary IDs are read.
for target, payload in re.findall(r'\$RC\("([^"\\]+)","([^"\\]+)"\)', source):
    marker = next((n for n in page.nodes if n.attrs.get('id') == target and n.tag == 'template'), None)
    content = next((n for n in page.nodes if n.attrs.get('id') == payload and n.tag == 'div' and 'hidden' in n.attrs), None)
    if marker is None or content is None:
        continue
    siblings = marker.parent.children
    start = siblings.index(marker)
    end, depth = start, 1
    for index in range(start + 1, len(siblings)):
        node = siblings[index]
        if isinstance(node, Node) and node.tag == 'comment':
            data = node.attrs['data']
            if data.startswith('$'):
                depth += 1
            elif data == '/$':
                depth -= 1
                if depth == 0:
                    end = index
                    break
    for child in content.children:
        if isinstance(child, Node):
            child.parent = marker.parent
    siblings[start:end + 1] = content.children
    if content in content.parent.children:
        content.parent.children.remove(content)
def descendants(node):
    for child in node.children:
        if isinstance(child, Node):
            yield child
            yield from descendants(child)
nodes = list(descendants(page.root))
ids = [n.attrs['id'] for n in nodes if n.attrs.get('id')]
labels = {n.attrs['for'] for n in nodes if n.tag == 'label' and n.attrs.get('for')}
def label_error(node):
    a = node.attrs
    if a.get('type') == 'hidden' or a.get('aria-label'):
        return False
    if a.get('aria-labelledby') and all(key in ids for key in a['aria-labelledby'].split()):
        return False
    return not (a.get('id') in labels or any(n.tag == 'label' for n in node.ancestors()))
def name(node):
    return node.attrs.get('aria-label') or node.text() or any(c.attrs.get('alt') for c in node.children if isinstance(c, Node) and c.tag == 'img')
result = {
 'mainCount':sum(n.tag == 'main' or n.attrs.get('role') == 'main' for n in nodes),
 'h1':[n.text() for n in nodes if n.tag == 'h1'],
 'ids':ids,
 'duplicateIds':sorted({key for key in ids if ids.count(key) > 1}),
 'missingImageAlt':[n.attrs.get('src') for n in nodes if n.tag == 'img' and 'alt' not in n.attrs],
 'unlabelledControls':[n.attrs.get('id') or n.attrs.get('name') or n.tag for n in nodes if n.tag in ('input','textarea','select') and label_error(n)],
 'unnamedActions':[n.attrs.get('id') or n.attrs.get('href') or n.tag for n in nodes if n.tag in ('button','a','summary') and not name(n)],
 'brokenReferences':[key for n in nodes for field in ('aria-labelledby','aria-describedby') for key in (n.attrs.get(field) or '').split() if key not in ids],
 'missingFragments':[n.attrs.get('href') for n in nodes if n.tag == 'a' and (n.attrs.get('href') or '').startswith('#') and n.attrs['href'][1:] not in ids],
 'forms':[{'action':n.attrs.get('action'), 'method':n.attrs.get('method'), 'enhanced':'data-api-form' in n.attrs} for n in nodes if n.tag == 'form'],
 'navs':[{'class':n.attrs.get('class'), 'label':n.attrs.get('aria-label'), 'links':[{'href':a.attrs.get('href'),'current':a.attrs.get('aria-current'),'name':a.text()} for a in nodes if a.tag == 'a' and n in list(a.ancestors())]} for n in nodes if n.tag == 'nav'],
 'images':[{'src':n.attrs.get('src'),'loading':n.attrs.get('loading'),'width':n.attrs.get('width'),'height':n.attrs.get('height')} for n in nodes if n.tag == 'img'],
 'video':[n.attrs for n in nodes if n.tag == 'video'],
 'details':[n.attrs for n in nodes if n.tag == 'details'],
 'html':next((n.attrs for n in nodes if n.tag == 'html'),{}),
 'styles':[n.attrs.get('href') for n in nodes if n.tag == 'link' and n.attrs.get('rel') == 'stylesheet'],
 'scripts':[n.attrs.get('src') for n in nodes if n.tag == 'script' and n.attrs.get('src')],
 'classes':sorted({c for n in nodes for c in (n.attrs.get('class') or '').split()})
}
print(json.dumps(result,ensure_ascii=False))
