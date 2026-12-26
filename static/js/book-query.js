const link = document.querySelector('.book-query a');
link.addEventListener('click', () => {
  const q = document.getElementById('q').value.trim();
  link.href = '/salute-jonathan/' + (q ? '?q=' + encodeURIComponent(q) : '');
});
