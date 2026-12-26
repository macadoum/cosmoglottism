for (const link of document.querySelectorAll('.book-query a')) {
  const path = link.pathname;
  link.addEventListener('click', () => {
    const q = document.getElementById('q').value.trim();
    link.href = path + (q ? '?q=' + encodeURIComponent(q) : '');
  });
}
