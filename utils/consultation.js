function isConsultationTrigger(text) {
  return typeof text === 'string'
    && /(?:^|[^\p{L}\p{N}_])consulta(?:$|[^\p{L}\p{N}_])/iu.test(text);
}

module.exports = { isConsultationTrigger };
